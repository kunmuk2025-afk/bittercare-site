# 비터케어 V22 공식몰 검토용 브랜치

기존 V21 정적 홈페이지를 기반으로 한 검토용 변경입니다. 운영 사이트에 자동으로 배포하거나 실제 결제를 시작하지 않습니다.

## 변경 사항
- 5M 22,800원, 10M 30,800원, 두 상품 모두 무료배송. 기존 쿠팡·네이버·G마켓 링크 유지.
- 공식 사용 가이드에 접근 차단/대체 씹기, 물리적 보호대, 쓴맛 스티커 비교 및 기존 의자 다리·문틀 부착 예시 이미지.
- 공식몰 /shop, 비회원 배송 입력, NICEPAY 카드 결제, 주문 상태 확인.
- D1에서 서버 가격 계산, 승인 서명 확인, 중복 승인 차단, 승인 오류 망취소 및 관리자 확인 상태.
- /shop-admin 주문 관리: 승인 주문 배송 준비 및 운송장 등록. 카드 결제 취소/환불은 초기에는 NICEPAY 관리자에서 수동 처리(향후 동기화 기능 별도).
- 결제 승인과 비에이로지스 주문 전달 대기 기록을 D1 batch로 원자적으로 저장. 비에이로지스 제공 엑셀 양식으로 주문별 1회 파일 발급, 실제 등록은 운영자가 일괄등록 메뉴로 수행. API 연동 개발비는 지출하지 않으며 자동 송장 회수는 미구현.

## 확인한 기존 설계
사용자가 제공한 2025 홈페이지 백업의 BitterBooks 영카트에 NICEPAY SIR 운영 설정이 존재한다. 운영 MID은 기존 8자리 설정에 SR 접두어를 붙이는 방식이며, MerchantKey로 SHA256 서명을 생성한다. PC는 nicepay-3.0.js, 모바일은 v3Payment.jsp를 호출한다. 실제 가맹점 계약은 bitterbooks 기존 등록 URL과 bittercare.com 신규 도메인의 사용 허용 여부를 NICEPAY/SIR에 확인해야 한다. 구 설정 키가 유효한지 확인하고 필요 시 재발급한다. 백업 원본, 실제 상점키, SQL 고객 데이터는 공개 저장소에 추가하지 않는다.

## Cloudflare Pages 설정
1. **Preview 환경**에 별도 D1 DB 생성, shop-schema.sql을 적용. 바인딩 이름: SHOP_DB.
2. Pages 프로젝트 설정 > Variables and Secrets에서 다음 값을 등록한다. 운영자만 입력할 수 있으며 Git에 커밋하면 안 된다.
   - NICEPAY_MID: 기존 영카트 운영 MID를 기준으로 SR 접두어 포함한 10자리 실제 가맹점 ID. 이미 접두어가 있으면 중복으로 붙이지 않는다.
   - NICEPAY_MERCHANT_KEY: 현재 유효한 키를 Secret 타입에 등록.
   - SHOP_ORIGIN: 승인된 정확한 https 공식몰 origin (운영은 https://www.bittercare.com, Preview는 승인받은 별도 URL).
   - 배송비는 대표님 확정에 따라 서버에서 0원으로 고정. 별도 SHOP_SHIPPING_WON 변수는 필요하지 않으며 수량과 무관하게 무료배송.
   - SHOP_POLICY: 검토된 실제 판매자 정보(상호·대표·사업자/통신판매 번호·주소·연락처), 배송 범위/비용, 배송일, 교환·반품비와 절차, 개인정보 처리 및 보유기간, 구매 약관을 포함한 전문.
   - SHOP_POLICY_REVIEWED: 내용을 법적/계약적으로 확인했을 때만 true.
   - SHOP_ADMIN_TOKEN: 새로 생성한 예측 불가 32자 이상의 Secret, 기존 관리자 비밀번호와 분리. Cloudflare Access 또는 WAF로 /shop-admin 및 /api/shop/admin-* 보호와 rate limit 추가.
   - SHOP_ENABLED: **기본 false**. 가맹점 도메인/서비스 승인, 세부 조건, 테스트/환불·대사 검증 및 영업 승인 완료 후에만 true로 설정.
3. NICEPAY에 PC/Mobile SDK 및 인증/승인 URL이 해당 SIR MID에 유효한지 확인하고 방화벽/ReturnURL 조건을 승인받는다.
4. 테스트: PC 및 모바일 각각 결제창 인증·실패/취소·승인·중복콜백·변조 금액·망취소·배송 등록 검증. 실제 운영 결제는 대표님이 승인한 금액으로만 실행한 후 NICEPAY 관리자 대사 및 환불 검증.
5. 판매 전 개인정보 보존/파기 주기, 문의·반품 업무 및 주문 알림(수동 주문 확인 또는 이메일 서비스) 정비. 완료 후 shop의 noindex를 제거하고 sitemap에 /shop을 추가, Product/Offer 구조화 데이터에 정확한 판매가격과 재고를 공개.
6. NICEPAY 결제 상태와 D1 상태가 다르거나 approving/review로 남으면 자동 재승인하지 않고 NICEPAY 관리자로 대사; 거래 확인 후 수동 취소/환불 및 DB 상태 정정 절차를 수립한다.

공식 문서:
- https://developers.nicepay.co.kr/docs/pg/auth/payment-window/
- https://developers.nicepay.co.kr/docs/pg/auth/authorization/
- https://developers.nicepay.co.kr/docs/pg/auth/net-cancel/
- https://sir.kr/services/pg/nice

**주의:** 본 브랜치의 로컬 테스트는 모의 결제이며 실제 가맹점 키/결제를 사용하지 않았다. PG 계약 활성 여부, SDK/콜백의 실제 호환성, 결제·취소 정상 동작은 운영 전 반드시 검증해야 한다.

## 비에이로지스 물류 등록 (엑셀 일괄등록, API 비용 없음)
- 2026-12-18 비에이로지스 위탁재고 화면에서 실제 SKU 확인: 5M = BC5M01, 10M = BC10M01. (재고수량은 변동하므로 코드에 하드코딩하지 않는다.)
- 자체 제작몰 API 연동은 업체가 별도 개발비 30만원을 안내했으므로 대표님 지시에 따라 진행하지 않는다. 기존 판매채널은 변경하지 않았다.
- 실제 화면 확인: 주문 → 주문관리 드롭다운 → 엑셀 → 주문엑셀 대화상자 → 주문정보 일괄등록 → 파일 선택. 제공 템플릿 `oder_sample.xlsx`, Sheet1, A:J 헤더: 받는분 / 받는분 연락처1 / 받는분 연락처2 / 우편번호 / 주소 / 배송요청 사항 / sku / 상품명 / 수량 / 판매가. 판매가는 대표님 확인에 따라 무료배송 주문의 **총 상품금액**(단가×수량)이다. 연락처·우편번호는 문자열, 수량·판매가는 숫자로 출력한다. checkout에 없는 연락처2·배송요청 사항은 공란이며 기본 주소와 상세 주소를 한 셀로 합친다.
- 승인 저장과 물류 대기 기록은 한 D1 batch 트랜잭션. 주문번호가 유일하므로 콜백 재전송 시 중복 대기 건을 만들지 않는다. 승인 실패/망취소/미결제는 등록하지 않는다. 기존 DB라면 먼저 shop-schema.sql을 다시 적용하여 신규 테이블/인덱스를 생성하고, 실제 기존 승인 건은 물류사와 대사한 뒤 이관한다(무조건 재전송 금지).
- 운영 개시 전 Preview에서 엑셀 5M 1개=22,800원, 10M 2개=61,600원, 우편번호/연락처 앞자리 0, 한글·특수문자 검증. 실제 BALGS 업로드 호환성은 업체 테스트 방법 또는 오픈 후 정상 유효 주문 1건으로 확인한다. 가짜 배송 주문은 업로드하지 않는다.
- 운영 개시 승인 후 매시간 신규 결제 주문 확인(실시간 API 없음). /shop-admin에서 확인 가능한 결제 승인 건을 우선 조회하되, 실제 NICEPAY 가맹점 승인 및 취소·환불·재고 상태, BALGS 수령자/연락처/SKU/수량 및 기존 배송 등록을 대사한다. 불확실·취소·품절 건은 발송 보류하고 보고한다.
- 확인 후 주문별 '비에이 엑셀 1회 발급' 버튼으로 BALGS_자사몰주문번호.xlsx 저장. DB 예약 기록으로 동일 주문의 추가 파일 발급을 거절한다. 파일에는 원본 양식에 없는 자사몰 주문번호 열이 없으므로 동일 파일을 재업로드하면 물류 시스템 자체에서 막아준다고 가정하지 않는다.
- 일괄등록 파일 선택 후 실제 물류사 주문 목록에서 수령인/주소/SKU/수량 및 등록 여부를 확인하고 비에이로지스 발급 주문번호를 /shop-admin의 '물류사 등록 확인'에 기록한다. 외부 주문번호 중복 기록 역시 DB에서 거절한다. 상태는 미등록 대기 → 엑셀 발급됨/등록 미확인 → 물류 등록 확인 → 배송 준비/발송 완료 순이다. 발급 자체는 실제 등록 성공을 의미하지 않는다.
- 다운로드 또는 업로드 결과 불명확 시 무조건 다시 업로드하지 않는다. 배송 등록 상태가 확인될 때까지 보류하고, 실제 미등록 여부가 확인된 경우 기존 발급 파일의 상태 및 책임자 확인 후 수동 복구한다. 등록된 파일은 안전하게 삭제하고 주문·개인정보·PG 비밀값을 채팅/공개 저장소에 게시하지 않는다. 로그인 만료나 확인 실패는 관리자에게 알린다.
- 실제 배송 후 운송장 번호를 관리자에 반영한다. 주문 업로드 및 송장 반영은 운영 브라우저 접근 권한과 로그인 유지에 의존하며 보장된 API 자동화가 아니다. 실제 배송 정보 전달은 생산 DB, 승인된 PG 운영, 개인정보 위탁 관련 계약/고지·보안 확인 이후에만 수행한다.
- 비에이로지스 고객센터: 070-7799-6670, https://balgs.com/. 고객 주소·전화 등 배송에 필요한 최소 정보만 공식 연동 계약에 따라 전달하고 카드정보·PG 비밀값은 전송하지 않는다.

## 로컬 검증
Node.js 24 이상에서 `node tests/shop-payment.test.mjs` 실행. SQLite 메모리 DB와 가짜 NICEPAY 응답을 사용하며 실제 결제 요청은 발송하지 않는다.



## V22 통합 관리자 보안 변경 (위의 이전 토큰 방식 및 관리자 주소를 대체)
- Pages advanced mode의 _worker.js에서 모든 API를 처리하며 /api/shop/admin-* 및 기존 관리자 HTML 접근은 404. 운영 관리자 주소는 ADMIN_PATH 환경 변수로 설정하는 16자리 이상 영숫자 경로이며 소스에 기록하지 않는다.
- ADMIN_ORIGIN은 운영 관리자 정확한 HTTPS origin, ADMIN_EMAIL은 bittercare@naver.com, ACCESS_ISSUER는 Cloudflare Access 팀 HTTPS origin, ACCESS_AUD는 신규 관리자 Access 앱 AUD. Access 앱에는 그 관리자 경로와 /api/admin/*을 포함하며 OTP 단독 로그인 방법, 정확한 이메일 허용, 세션 1시간. 서버에서도 서명/발급자/AUD/이메일/만료/호스트를 검증한다. 이후 기존 ADMIN_USER 및 ADMIN_PASSWORD_HASH 비밀번호 인증과 1시간 HttpOnly 세션이 추가로 요구된다. 기존 세션 무효화. SHOP_ADMIN_TOKEN은 사용하지 않는다.
- Fail closed, 운영/미리보기 분리, 이전 배포 URL 및 pages.dev 보호, 새 관리자 접근 검증 후에만 운영 전환. 기존 경로에 대한 Access 차단은 이전 배포에도 적용해야 한다. 공개 홈페이지 및 문의/방문 기능은 유지.
- Cloudflare Email Sending의 verified destination으로 bittercare@naver.com 등록 및 메일 수신 확인. notifications@bittercare.com 발신 도메인 설정 후 전용 Email Sending Write 권한의 API 토큰만 Secret EMAIL_API_TOKEN으로 저장, EMAIL_ACCOUNT_ID 및 EMAIL_FROM 설정. 무료 플랜에서 검증된 주소에 한해 발송. 승인 저장·물류 대기·알림 대기 기록은 한 DB batch로 저장하며 알림은 주문번호/상품/수량/가격만 발송, 고객 주소 전화번호 등은 포함하지 않는다. 실패·모호한 경우 자동 재전송하지 않고 관리자 대사 대상으로 표시. 실제 이메일 수신 및 승인 결제 확인 전 SHOP_ENABLED=false 유지.
- 테스트: node tests/admin-access.test.mjs 및 node tests/shop-payment.test.mjs.


## 운영 카드 승인 검증 (2026-12-23)
- 신규 NICE MID SRbcare00m 및 해당 MID의 암호화 Secret NICEPAY_MERCHANT_KEY 사용. 이전 MID의 키를 혼용하지 않는다.
- SHOP_ENABLED=false, SHOP_TEST_ENABLED=true, SHOP_PG_APPROVED=true 조건으로 관리자 전용 실제 5M 1개(22,800원) 검증만 허용한다. 일반 구매는 계속 차단된다. Access와 관리자 세션을 모두 검증한다. 테스트 주문은 고객 배송 정보 보관, 물류 등록 및 신규 고객 주문 알림 대상에서 제외된다.
- 관리자 본인이 NICE 결제창에서 승인 후 NICE 가맹점 관리자에서 취소하고 거래 내역 및 내부 주문 상태를 대사한다. 실제 승인 및 취소 검증이 끝나기 전 SHOP_LIVE_VERIFIED=false 유지.
- 실제 판매 정책 및 개인정보 국외처리/위탁/보존 조건을 확인하기 전 SHOP_POLICY_REVIEWED=false 유지. 고객 공개 전 정책 검토, 배송·반품 및 알림 검증을 완료한다.
- 실제 공개 전환은 SHOP_TEST_ENABLED=false, SHOP_LIVE_VERIFIED=true, SHOP_POLICY_REVIEWED=true, 유효한 SHOP_POLICY 및 PG 설정, SHOP_ENABLED=true가 모두 필요하다. 모의 테스트 자체는 운영 승인 증거가 아니다.


## 2026-12-23 공식몰 가격 조정
- 스마트스토어 할인 전 가격 5M 29,900원 / 10M 39,800원, 대표 승인 자사몰 결제 가격 21,800원 / 29,800원(각 1,000원 추가 할인), 무료배송.
- 실제 승인 금액은 서버 PRICES 및 저장된 주문별 결제 금액을 사용한다. checkout의 expectedAmount가 현재 서버 금액과 다르면 결제창을 열지 않는다. 이전 가격으로 생성한 주문의 승인은 저장된 금액을 유지한다.
- 운영 Cloudflare SHOP_POLICY 내 상품 가격, 홈페이지 구매 버튼과 공식몰 상품 선택 표시를 함께 갱신한다.

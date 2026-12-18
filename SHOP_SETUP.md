# 비터케어 V22 공식몰 검토용 브랜치

기존 V21 정적 홈페이지를 기반으로 한 검토용 변경입니다. 운영 사이트에 자동으로 배포하거나 실제 결제를 시작하지 않습니다.

## 변경 사항
- 5M 22,800원, 10M 30,800원, 두 상품 모두 무료배송. 기존 쿠팡·네이버·G마켓 링크 유지.
- 공식 사용 가이드에 접근 차단/대체 씹기, 물리적 보호대, 쓴맛 스티커 비교 및 기존 의자 다리·문틀 부착 예시 이미지.
- 공식몰 /shop, 비회원 배송 입력, NICEPAY 카드 결제, 주문 상태 확인.
- D1에서 서버 가격 계산, 승인 서명 확인, 중복 승인 차단, 승인 오류 망취소 및 관리자 확인 상태.
- /shop-admin 주문 관리: 승인 주문 배송 준비 및 운송장 등록. 카드 결제 취소/환불은 초기에는 NICEPAY 관리자에서 수동 처리(향후 동기화 기능 별도).
- 주문 알림 이메일 및 택배 자동 연동은 이 버전에 포함되지 않음.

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

## 로컬 검증
Node.js 24 이상에서 `node tests/shop-payment.test.mjs` 실행. SQLite 메모리 DB와 가짜 NICEPAY 응답을 사용하며 실제 결제 요청은 발송하지 않는다.

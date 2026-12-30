# タスク: Task Calendar v1（日／週／月ビュー＋チェックボックス＋タイマーのタスクカレンダー）を作る

- **作成日**: 2026-07-14
- **関連仕様**: `apps/task-calendar/specs/task-calendar-v1.md`
- **優先度**: 高

## ゴール

- [x] 仕様書の「完成の定義」をすべて満たす（詳細はそちらを正とする）
- [x] `apps/task-calendar/` にアプリ一式（index.html / style.css / tokens.css / app.js / README / CHANGELOG / specs）が揃っている
- [x] mainへのマージ（PR経由・オーナー確認）

## やることリスト

- [x] 仕様書を書く（`templates/spec.md` から）
- [x] Lucideアイコンを取得してインラインSVG化（CDN不使用）
- [x] tokens.css を雛形からコピーし、アプリ固有トークン（エメラルド `#00C896`）を追加
- [x] 3ビュー（日／週／月）＋日付ナビ＋タスクCRUD＋タイマーを実装
- [x] ブラウザで主要フローを手動確認（testing-policy準拠）
- [x] PWA化（manifest・アイコン・Service Worker。オフライン起動をブラウザで確認済み）
- [x] STATUS.md 更新
- [x] PR作成
- [ ] Portal（玄関）への掲載 → **別タスク・オーナー判断待ち**（Dashboardのリンク上限ガバナンスに関わるため）

## 作業ログ

### 2026-10-06（Buddy実装・公開）

- v110: 独立buddy.js/css、標準透過画像3種（もこ・ステラ・ぽこ）、自作PNG/WebP縮小保存、位置/名前/呼ばれ方/口調/ON・OFF、FAQ検索と任意のAI会話を実装。既存データには触れず、Buddy設定は専用localStorage・会話はメモリのみ。閉じる/ログアウト時に破棄。
- 独立Workerは既存bookingの本人認証のみを再利用。固定無料モデル、日30回/5秒間隔、512token、会話保存なし、予定/日記/プロフィール/画像の送信なし、有料fallbackなし。公開先とVersion/操作手順は`apps/task-calendar/buddy-worker/README.md`。Free契約確認後に両フラグtrueで公開済み。401/403確認済み。
- 検証: Buddy単体5件＋SQLite runtime 1件成功。隔離Chromiumの320/390/1440幅・ライト/ダーク、画像/位置再読込、IMEイベント、ログアウト/同意、XSS文字列、上限表示を確認。既存booking単体18件、v108ブラウザー回帰も成功。検索結果が2件なのに1件と決め打ちしたテストを修正。実メール・予定の作成なし。
- [PR #94](https://github.com/lovesoccer4798-debug/html-apps/pull/94)作成済み、未マージ。残り: 本人マージ→本番で設定「Buddy」をONにして任意の合成入力で実AI日本語回答確認。会話はモック検証であり、実AI応答/iPhone実機は未確認。認証トークンや実データを抽出してテストしない。料金プラン変更なし。既存`task-calendar-api`ビルド失敗は別件として扱う。

### 2026-10-05（Buddy着手）

- 安全境界・無料枠対話＋FAQ案を本人承認。標準3種類は「かわいい」指定。仕様/ADRを確定して独立モジュールで実装する。PR #93マージ確認済み、codex/taskare-buddyで作業。

### 2026-10-05（Buddy相談・方式の承認待ち）

- 希望: 画面内をドラッグ移動できる浮遊キャラクター。タップで検索・FAQ・対話・励まし。標準3デザインとユーザーの透過画像、表示ON/OFF、Buddy名と本人の呼ばれ方設定。参考画像は見た目の参考のみ。
- 分類案: 既存TaskAREの独立追加機能。AI接続は別ADRで確定、NEST Phaseは変えない。今は提案に留め実装しない。
- ローカルFAQ/用意した励ましにはAI利用料不要。ただし自由対話とは明確に区別する。自由対話はWorkers AI Free対応モデルを候補とし、有料化・クレジット購入・自動チャージなし、上限時FAQへ切替を提案。実アカウントの現契約・日本語品質・データ利用条件は採用前に確認。予算アラートだけを上限保証に使わない。
- 公式 https://developers.cloudflare.com/workers-ai/platform/pricing/ を確認。Freeは日10,000 Neuronsまで、超過は失敗、Paidは超過課金、一部モデルは有料必須。無料が永久に続く保証はしない。
- 提案の安全境界: アプリ内FAQ検索が初期対象（Web検索は別）。日記・予定・他人のプロフィールを自動でAIへ渡さない。会話送信時の同意、履歴削除、画像の端末保存/容量制限、誤回答対策、ドラッグとタップの区別、入力欄や下部ナビへの重なり回避、動きを減らす設定が必要。
- 次: 無料枠内の自由対話を含めるか、外部通信なしのFAQ型から始めるか本人確認。今回アプリ/インフラ変更、実データ取得、AIリクエストはなし。

### 2026-10-05（日程候補5件・最初の共有案内文）

- [PR #93](https://github.com/lovesoccer4798-debug/html-apps/pull/93)作成済み、マージしていない。画面側は本人マージ・Pages反映待ち。
- 本人確認により候補は5件、時間は60分でよい。30/60/90分の既存選択は維持。PR #92マージと本人の自動案内成功報告を確認。
- 通常・自動案内双方の候補上限を5件に統一。確定後メールとは別に、設定保存できる最初の案内文を追加。発行時に全文確認・文面とリンクのコピー、履歴から再コピー可能。URLの差し込み忘れは末尾へ自動追加。
- 重複防止を調査。TaskAREローカル予定は表示中10秒後/以降60秒ごとに同期して候補停止。既に開いた相手フォームは自動更新されないが停止済み候補の回答は拒否。Google primaryは回答後の予定作成直前に照合し停止。アプリ終了中の未同期ローカル予定や他のGoogleカレンダーまでは保証しない。今回の範囲ではこの仕組み自体は変更しない。
- 単体18件（5件受付・6件拒否・5番目回答/停止・Google重複時未送信を含む）、SQLite runtime 1件、隔離ブラウザー回帰成功。320/390/1440px確認、390px画像確認。実メール送信・予定作成なし。
- 独立Workerのバリデーションだけ再公開済み。Version 7452c44b-8c91-41a6-b673-62f750829e2a。料金・秘密設定・送信上限は変更なし。画面資材とSWキャッシュv109、PR準備中。

### 2026-10-04（本人認証付きAPI有効化・接続先PR準備）

- [PR #92](https://github.com/lovesoccer4798-debug/html-apps/pull/92)作成済み。コミットd2c41d2。マージは行っていない。

- secret listでGOOGLE_CLIENT_SECRET / OWNER_UID / TOKEN_KEYの3つを確認（値は取得せず）。Google専用クライアントの入力欄からリダイレクトURIだけを抽出して正しいWorker callbackと確認。Workers Free（0ドル・現在の計画）を再確認。
- 両有効化フラグをtrueにして独立Workerのみ再デプロイ。Version 07ce1b18-bc53-4f95-8c6b-6ccbc073bfc9。未認証owner/statusは401、許可外Originは403。所有者UIDの値の正しさは本人ログイン時の確認が必要。
- フロントTC_BOOKING_API_URLを実originへ設定。firebase-config資材とSWキャッシュだけ108.1へ更新。旧Googleカレンダー認証IDや他資材は変更しない。node単体15件、隔離ブラウザーv108回帰成功（外部通信モック）。実Google追加同意・実メール送信はまだなし。
- 次は接続先PRを本人がマージ→TaskARE設定「日程確定の自動案内」→Google追加連携を本人操作。送信元一致と自分宛のテスト日程のみで実送信確認する。既存meetリンクは従来どおりで、新規自動案内リンクにのみ適用。

### 2026-10-04（Google秘密確認・暗号鍵登録・UID待ち）

- secret listでGOOGLE_CLIENT_SECRET登録を確認（値は取得せず）。TOKEN_KEYが存在しないことを同じ一覧で確認してから、Node crypto.randomBytes(32)をhex化してWrangler stdinへ直接渡し秘密登録。値の表示・ファイル保存なし。
- 空のOWNER_UID通常変数をローカル専用configから除き、Firebase公開Web APIキーを既存configから反映。独立Workerへ再デプロイ成功、Version fdf005e6-bb7a-4468-bc3c-decc442eb11e。両有効化フラグfalseを維持。secret listでGOOGLE_CLIENT_SECRET/TOKEN_KEY保持を再確認。
- UIDも秘密設定として扱う。Firebase Authenticationユーザー画面とCloudflareのOWNER_UIDフォーム（Secret ON）を開き、本人のUIDコピー・貼り付け・デプロイを本人へ依頼。UID値自体は取得/表示していない。次回はまずsecret listでOWNER_UIDの有無を確認し、既存TOKEN_KEYを再生成しない。追加Google同意・メール送信は未実施。

### 2026-10-04（専用OAuthクライアント確認・シークレット登録待ち）

- 本人の作成報告後、一覧で「TaskARE 自動案内」（ウェブ、10/4作成）を確認。作成ダイアログや秘密値は読み取っていない。専用ID末尾vh79qmn32vgi02u5b22fuk94vrf8on1iをローカル専用configへ反映。
- PUBLIC_URLとGOOGLE_CLIENT_IDを無効状態の独立Workerへ反映。Version: 94047ecd-7346-408c-b4e1-5809e6698e22。ENABLED/FREE_PLAN_CONFIRMEDはfalse、所有者UID/公開Firebaseキーは空欄、TOKEN_KEY未登録。既存連携と料金プラン変更なし。
- Cloudflare taskare-booking設定→変数追加フォームを開き、名前GOOGLE_CLIENT_SECRET、秘密チェックONまで準備。値の入力・確認・送信は本人操作へ引き継ぎ、秘密値は見ない。作業中タブを保持。次はCLIのsecret list等で名前のみ確認する。GoogleリダイレクトURIの実値もまだ未検証、追加同意と実送信は未実施。

### 2026-10-04（認証成功・無効状態で公開）

- 本人が無料条件でWrangler同意ボタン操作を承認。安全審査が「アカウントと請求」分類を警戒して一度拒否したため、表示を展開してAccount Readのみ、開発者権限はWorkers Scripts Writeのみと確認後、同じ操作を再試行して成功。whoamiで限定4スコープとKeychainによる暗号鍵管理を確認。権限追加なし。
- 実画面でWorkers Free（月額0ドル・現在の計画）を再確認。独立taskare-bookingをENABLED=false / FREE_PLAN_CONFIRMED=false、Google情報空欄のまま公開。Version: dcd051d8-9cd6-4953-b942-3d35bd2755d1。URL: https://taskare-booking.love-soccer4798.workers.dev 。GETで503 setup_requiredを確認。料金・既存Worker・実データは変更なし。
- ローカル専用wrangler.jsoncのPUBLIC_URLだけ実URLへ更新（未再デプロイ）。フロントTC_BOOKING_API_URLは空欄のまま。
- 既存認証への影響を避けるため同じGoogleプロジェクトに専用OAuthウェブクライアント「TaskARE 自動案内」を本人に作成してもらう。認証情報作成の最終操作は行わず、Google作成画面で引き継ぎ。リダイレクトURI: https://taskare-booking.love-soccer4798.workers.dev/oauth/callback 。JSオリジン不要。シークレットはチャットへ貼らず、本人がCloudflareの秘密設定へ登録する。クライアントIDも別途Workerへ設定、フロントの既存カレンダー認証IDは変えない。

### 2026-10-04（公開用認証の再試行）

- 本人の「操作できる」回答でWrangler認証を再開始。通常方式はブラウザー表示待ちを含め期限切れ、device方式へ変更。
- device方式では本人へコードと認証先を案内し、コード入力を補助して同意画面まで到達。ただし本人の承認前に5分で終了。ログイン未完了、公開/秘密登録/課金変更なし。プロセスは両方終了。
- 次回は新規コードが必要。繰り返し期限切れを防ぐため、Wranglerに与える権限（account:read / user:read / workers_scripts:write / 自動追加のoffline_access）を具体的に説明し、同意ボタン操作の明示許可を得る。新しい資格情報の作成・変更、Google追加同意は引き続き本人操作。

### 2026-10-02（Gmail API有効化確認）

- 本人から完了報告後、Google CloudのGmail API詳細画面でステータス「有効」を確認。Calendar APIは前回確認済み。メール送信・追加Google同意・デプロイはまだ行っていない。
- Wranglerログインは`--use-keyring --scopes account:read user:read workers_scripts:write`に限定して開始し、Chromeの公式同意画面で本人操作へ引き継いだ。`offline_access`はCLIが自動追加するため明示指定不可。初回の明示指定はエラーで終了し、上記の有効なスコープで開始し直した。OAuth URLや秘密値は記録しない。
- 認証待ちがタイムアウトしプロセス終了。期限切れの作成タブは閉じた。次回、本人が操作できる時に新規ログインを開始する。未認証のまま。
- ローカル専用`booking-worker/wrangler.jsonc`を用意（gitignore確認済み）。既知のCloudflareアカウントと公開APP_URLのみ設定、機能フラグは両方false、Google情報と所有者UIDは空欄。dry-run成功、デプロイなし。秘密値は未作成・未登録。

### 2026-10-02（自動案内の無料公開準備）

- オーナーが無料条件で続行を依頼。PR #91はマージ済み、origin/mainと実装差分なし。`codex/taskare-booking-activation`へ移動し、単体15件を再実行して成功。
- 実画面でWorkers Free、Firebase Sparkを再確認。Google Auth概要にも「Cloud請求先アカウントが関連付けられていない」と表示。OAuthは外部・本番環境、Calendar API有効、Gmail API未有効。
- Gmail API有効化ボタンの直前で承認を質問。Google追加同意・認証情報登録・公開・実送信は未実施。Wrangler whoamiは未認証。既存task-calendar-apiのPRビルド失敗は未修正、今回の独立Workerとは別。
- 再開: Gmail API承認回答を確認。https://console.cloud.google.com/apis/library/gmail.googleapis.com?project=task-calendar-2312e 。公開APP_URL候補は実ブラウザーで確認した https://taskare.pages.dev/ 。Google OAuth設定 https://console.cloud.google.com/auth/audience?project=task-calendar-2312e 。公開前チェックリストに従い、認証情報の新規登録は本人操作へ引き継ぐ。請求先登録や有料化は行わない。

### 2026-10-01（PR作成の依頼）

- `fdbc426`をコミットしてpush、[PR #91](https://github.com/lovesoccer4798-debug/html-apps/pull/91)を作成。背景改善の既存コミットも含む。マージ・本番公開はしていない。
- 最新依頼は「問題ないのでPRまで」。GitHub `lovesoccer4798-debug/html-apps` の既存作業ブランチをpushしてPRを作成する。本番Worker公開・Google API有効化・追加権限・マージは今回の範囲外。
- origin/mainをfetchして既存PR重複なしを確認。サーバー単体15件とSQLite workerdテストを再実行して成功。画面/回帰/オフラインの成功記録もPRへ記載する。

### 2026-10-01（v108 日程確定メールのローカル実装・公開前）

- 追記: 本人より旧Googleカレンダー連携とTaskAREログインは「同じアカウント」と回答。無料Worker公開・Gmail API有効化・OAuth戻り先追加・暗号化認可保管の操作前承認を質問中。まだ外部設定は変更していない。
- 「そのまま進める」承認後、独立`booking-worker/`と`booking-client.js`を追加。既存`meet`/Notion/通知Worker/Firestoreルールを変更しない。新URLは`?booking=`。
- 相手のメール/名前/備考/オンライン・対面、会場、確定本文、控え、結果更新・確認付き再試行を実装。テンプレートは既存の候補案内と分離。アプリはサーバー結果を1分間隔で取り込み、メモの追記と削除履歴を保持する。
- Workers Free + SQLite Durable Object、Firebase UID限定認証、Google主体照合、PKCE/state、更新トークンAES-GCM暗号化。予約競合、件数/送信上限、保持期限、有限リトライ、Gmail結果不明時の自動再送停止。Googleカレンダー招待は併送しない。
- `node --test .../worker.test.mjs` 15件成功。SQLite workerdスモーク成功。workerdが`redirect:error`非対応だったため、manual＋3xx拒否へ修正。dry-runビルド成功（公開はしていない）。
- v108隔離ブラウザテスト成功: 320/390/1440px・明暗、回答/控え再表示、本文、リンク作成、重複取込防止/メモ追記/削除後復活防止。320px背景のはみ出しを修正。画像は`/tmp/taskare-v108/`。v106回帰・オフライン検証・diffチェックも成功。実データ・実API送信なし。
- 既定無効: `TC_BOOKING_API_URL=''`、Worker `ENABLED=false`。Gmail API有効化・OAuth設定・追加同意・秘密登録・クラウド公開・実送信・実機iPhoneは未実施。旧Google連携には主体情報がないのでFirebaseログインとの同一性を本人へ質問中。
- 次: アカウントの回答を確認。`booking-worker/README.md`のチェックリストに従い、安全な公開と権限追加の直前に操作内容を確認する。送信先は本人のテスト用メールに限定して初回実検証。PR未作成、今回の実装は未コミット。

### 2026-10-01（現在の無料プランを実画面で確認）

- ユーザーの再開依頼を受け、Chromeのログイン済み管理画面を読み取り専用で確認。Firebase対象プロジェクトはSpark/月額0ドル。Cloudflare対象アカウントはWorkers Free/0ドル/現在の計画。ドメインプランと取り違えていない。
- Firebase全般設定のプロジェクト番号とローカルGoogle OAuthクライアントIDの数値部分が一致。Sparkと公式仕様から有効な請求先未連携と判断。Cloud Billing画面自体と過去請求、他サービス契約は未確認。
- 契約変更・認可追加・API有効化・デプロイ・メール送信はなし。自動メール未実装。確認結果と残る範囲はcost-safety仕様へ記録。今回はドキュメントのみ、diffチェック実施。

### 2026-10-01（終了時の現状確認・次回引き継ぎ）

- ユーザーの最新指示により、今回は現状整理のみ。新規実装・設定変更は進めない。
- ブランチ `codex/taskare-background-clarity`、最新コミット `9e45253`。v107背景修正はローカル実装・検証済み、push/PRは未実施。仕様・監査・進捗ドキュメントに未コミット差分あり。今回コード変更がないためテスト再実行なし。
- ユーザーがログイン完了を連絡。Chrome側のFirebase/Cloudflareダッシュボードタブは確認できたが、実契約ラベル・請求先・請求額は未確認。アプリ内ブラウザとはセッションが異なるので、次回はChrome側で確認する。
- 次回: 読み取り専用の実契約確認を先に実施。Workersの契約とドメイン契約を区別し、Google OAuth対象プロジェクトも取り違えない。契約変更・請求先登録・API有効化・公開は行わず、無料運用の条件を確認してからメール機能の続きへ進む。

### 2026-10-01（自動課金回避の条件・既存利用監査）

- ユーザーは自動課金リスクがあるならメール機能不要と明示。無料契約確認・請求先登録なし・上限で停止を有効化条件とした。`specs/task-calendar-cost-safety.md`に監査結果と公式資料を記録。
- 既存Firebaseの同期/写真/日程・プロフィール回答とCloudflare中継は、契約がBlaze/Paidなら従量課金になり得る。コードに決済処理がなくても無課金とは断定しない。
- Google公式のGmail/Calendar APIの2026年中の超過課金予定を確認。従来の「無料」の説明を無条件には適用しない。
- Firebase/Cloudflare Dashboardはログイン画面。実プラン・請求額・Google請求先紐づけは未確認、ユーザーログイン待ち。課金設定変更・API有効化・公開・認可追加は一切していない。

### 2026-10-01（v107背景修正・日程案内要件確定）

- PR #90はマージ済みを確認。`codex/taskare-background-clarity`で作業。前回の未コミット相談記録を保持。
- 回答確認: 連携中のGoogleアカウントのGmailから、閉じたアプリでも送信。オンラインは備考に先方URLがあってもMeetを並列発行。備考をTaskAREのmemoとGoogle説明へ保存。
- メール要件/安全設計案: `apps/task-calendar/specs/task-calendar-scheduling-mail.md`。自動処理サーバー追加として提案、既存の公開meetへ個人情報を追加しない。実装・公開・Google追加認可は未実施。
- 背景はv107として実装。画像全体の色被せ16%、ダーク画像opacity .8、ヘッダー/時刻/見出しに読み取り面。v107の40条件、v106回帰、オフライン31資材テスト成功。外部API実行・実ユーザーデータ使用なし。実機iPhone未確認。

### 2026-10-01（日程案内メール・背景の視認性、相談）

- オーナー相談: 候補選択画面にメール/対面・オンライン入力、確定案内メールに会議リンクとGoogleカレンダー追加導線、設定から編集できる確定案内文。背景の色被せも薄くしたい。
- 現状確認: `meetWatch`はオーナー側アプリで予定確定・Meet作成を実行。相手側は候補選択と共有リンク表示のみ。`schedTemplate`は候補案内用で確定メールではない。
- 提案: 確定案内テンプレートを候補案内と分離し、日時/形式/会場またはURL/追加リンクを差し込む。メールアドレスは公開取得可能なmeetドキュメントへ保存せず、サーバー側で保護する。閉じたアプリでも自動送信するには確定/Meet作成/重複防止/送信状態管理をサーバーへ移す設計が必要。
- Googleカレンダー追加は相手が確認・保存する導線。自動招待メールもGoogle Calendar APIで可能だが自由な定型メールとは区別する。
- 背景はexpressive-themes.cssのアプリ全体88%色被せと暗色時画像opacity .22が主因。背景を見せて文字の読み取り面だけ保護する方向を提案。相談段階でアプリコード変更なし。
- 次の確認: 送信元（普段のGmailか独自ドメイン）、会議URL（Google Meet自動発行か毎回指定）。サービス選定・料金・権限・公開変更は未実施。

### 2026-09-23（v106 = 読む・記す操作と情景のつながり、実装・検証）

- PR #89マージ済みを確認。`codex/taskare-reading-scenes` で作業。
- 仕様: `apps/task-calendar/specs/task-calendar-v106.md`。背景の連続性、文字選択中のスワイプ抑止、記念日メモ、タイマー2種、ライト切替色。実ユーザーデータは使用しない。
- ヘッダー・カレンダーフィルターの不透明な帯を撤去し、アプリ全体に共通の読み取り面を配置。短いページでも背景が途中で濃く戻らない。
- 記念日メモは任意文字列として互換追加しtextContent描画。通知サーバー用データには含めない。追加タイマーは既存画像を共用し取得量は増加なし。
- v106/v105/v104・オフラインテスト成功。メモの再起動/編集/旧データ/HTML非解釈、入力・文字選択・複数指の抑止/通常スワイプ、タイマー2種完了記録、320/390/1440px明暗36組合せ、日/月・横画面を確認。実機iPhone選択ハンドル操作は未検証。
- コミット `105edae` 作成。pushは安全審査で拒否（今回のペイロードへの明示承認不足）。送信先 `lovesoccer4798-debug/html-apps`、ブランチ `codex/taskare-reading-scenes`。迂回せず今回の送信承認待ち。PR未作成、マージなし。
- その後ユーザーが今回の送信・PR作成を明示承認。push成功、[PR #90](https://github.com/lovesoccer4798-debug/html-apps/pull/90)作成済み。マージは行っていない。

### 2026-09-23（v105 = リマインド表示修正・情景デザイン、ローカル検証完了）

- PR #88のマージを確認。専用ブランチ `codex/taskare-immersive-designs` で作業。
- 仕様: `apps/task-calendar/specs/task-calendar-v105.md`。通知チェックの共通CSS衝突、モバイルヘッダー両端、名称変更、3デザイン・タイマー1種が対象。通知サーバー未設定の状況は変わらない。
- 共通inputのappearance:noneがチェック表示を消す問題を局所修正。6項目のタップ・保存・再表示・解除を検証。
- 旧3デザインのモバイルヘッダーを全幅化。「デザイン」へ改称。生成したローカル画像でアクアリウム・木漏れ日の森・銀河のアトラスを追加、明暗/OS切替に対応。アクアリウムタイマーは既存計時・完了記録を再利用。
- v105/v104/v102ブラウザテスト成功。320/390/1440pxの36組合せ、タイマー横画面、画像読み込み・日付の視認性を確認。オフラインテスト31資産、通知クライアント3件・Worker4件、構文・diffチェック成功。実機Safariは未確認。
- コミット `8341d32` 作成済み。pushは安全審査により拒否（送信先と内容の明示承認不足）。既存originは `https://github.com/lovesoccer4798-debug/html-apps.git` と確認。迂回せず承認待ち、PR未作成。承認後に専用ブランチをpushしてPR作成する。ユーザーデータ・本番通知設定は変更していない。
- その後、ユーザーが送信・PR作成を明示承認。push成功、[PR #89](https://github.com/lovesoccer4798-debug/html-apps/pull/89) 作成済み。マージは行っていない。

### 2026-09-23（v104 = 実装・ローカル検証完了、PR #88作成済み）

- 追加機能: 敬老の日等の祝日・6段階の通知日、Web Push登録/解除/テスト画面、あのねノートのリンク、無料の端末内語句ハイライト、素材付き3テーマ。
- 中断時の画像未配置・版不統一を解消しv104へ統一。記念日のチェックボックス保存不具合、祝日の周年誤表示、ダークテーマの日付/操作/予定文字の視認性を修正。
- `reminder-worker` の4テスト成功（年またぎ/うるう日/祝日、認証/入力/古い予定拒否、再送/重複/失効、実際のWeb Push暗号化）。Wrangler公開なしdry-run成功。`npm install`時の監査は脆弱性0件。
- `tests/v104.cjs` 成功（追加操作、リンクXSS防止、ハイライト原文/日数、390px/1440px明暗12枚）。`tests/v102.cjs`、`tests/origin.cjs` も成功。実ユーザーデータ/外部APIへ送信せず検証。
- 端末登録の応答が失敗した場合を「未確認」として解除可能にし、`tests/reminder-client.cjs` の3テストで確認。通知タップの記念日/従来タイマーの遷移を分離。Service Workerの末尾欠落も修正し、全新規JSの構文チェック成功。
- `tests/offline.cjs` で実際のローカルHTTP上のService Worker有効化・28資材のキャッシュ・オフライン再起動に成功。外部通信・本番データアクセスなし。diff checkも成功。
- 新しいWorkerは未デプロイ・VAPID未生成。サーバー設定を今回進めるか質問中。無料枠の本番CPU時間とiPhone閉鎖時の受信は未確認。これらを完了扱いにしない。セットアップ手順: `apps/task-calendar/reminder-worker/README.md`、判断: `docs/adr/20260923-taskare-reminders-highlights.md`。
- 既存 `task-calendar-api` のビルド問題は変更対象外。mainとの差分取り込み不要をfetch後に確認。[PR #88](https://github.com/lovesoccer4798-debug/html-apps/pull/88) 作成済み、マージなし。Cloudflare初期設定の承認待ち。

### 2026-09-22（v104 = 大切な日の通知・ハイライト・リンク・テーマ、着手記録）

#### 2026-09-23 中断時の申し送り（以下は当時の記録、最新状況は上記）

- `app.js`/`index.html`/`sw.js` に途中の接続あり。新規 `reminder-core.js`（日付計算）、`reminder-client.js`（端末登録UI）、`reminder-worker/`（専用配信Worker、依存取得済み）、`record-tools.js`（リンク・語句抽出）、`expressive-themes.css` を追加。構文確認はapp.jsのみ実施。統合テスト・実機確認は未実施。
- 最優先: `sw.js` が参照する `assets/gallery.png` が未配置。生成済み元画像は `/Users/apple/.codex/generated_images/01a09a84-b0ff-7b60-8052-1a3d64723f05/exec-893b476f-c059-4f97-bbd5-214fb0cb9e96.png`。確認してコピーする。コラージュ画像は配置済み。
- 既存キャッシュ/版表示はv103のまま。新JS/CSSのみv104指定。検証後に版を統一する。現状では公開・マージ不可。
- 未完了: 祝日/年またぎ/うるう日テスト、通知Workerの認証・配信失敗/重複テスト、Playwright操作と明暗/モバイル/PCスクリーンショット、既存v102/origin回帰テスト。
- 通知のレビュー課題: 端末登録成功後に予定送信が失敗した際の中途半端な登録、複数端末の古い予定上書き、許可失効、リクエストサイズ上限、朝9時配信の無料枠CPU予算。利用者向け接続/解除/再送手順と、専用Worker初期設定の文書・ADRが未作成。既存task-calendar-apiには触れていない。
- ハイライトは生成AIではなく端末内の明示的な語句集計。あのねノートの既存文字列は維持。外部への日記送信なし。
- 新規PR/コミット/デプロイなし。サーバー未設定、スマホ閉鎖時の通知はまだ利用可能と案内しない。テスト完了後にCHANGELOG/README/STATUSを更新し、論理単位でコミット・PRを作成する。

- 仕様: `apps/task-calendar/specs/task-calendar-v104.md`。ブランチ: `codex/taskare-reminders-highlights`（PR #87マージ済みmain起点）
- ユーザーはアプリ終了中にも届く通知を希望。配信サーバーの初期設定が必要なWeb Pushを実装する。設定前の有効表示・未検証の配信成功は報告しない
- 振り返りは無料の端末内抽出。生成AIや感情診断として扱わず、根拠の記録を表示する

### 2026-09-21（v103 = 原点ノート、実装完了）

- オーナーから専用ページでの実装承認。大切にしたい言葉/やめたい行動、それぞれの理由、本・YouTube等の参考資料、任意のひとことを記録する
- 仕様: `apps/task-calendar/specs/task-calendar-origin.md`。個人同期・バックアップに含め、共有やNotionには送らない
- 作業ブランチ: `codex/taskare-origin-notebook`。PR #86マージ済みのmainから開始
- メニューから専用ページへ。全文を読む1列レイアウト、2分類のタブ、理由、参考資料最大5件（書名だけでも可）、ひとこと、固定/編集/削除取り消しを実装。未保存の破棄確認つき
- `tests/origin.cjs` PASS: 追加/編集/リンク/不正URL拒否/変更破棄/削除取り消し/再読込/固定/HTMLエスケープ/個人同期ペイロード/保存。スマホ390px・PC1440pxの明暗×2分類8画面を確認
- 既存 `tests/v102.cjs` 回帰PASS。JavaScript構文・差分検査PASS。iPhone実機と本番Firebase同期は未実行
- PR: https://github.com/lovesoccer4798-debug/html-apps/pull/87 。マージ・本番データ操作は行っていない

### 2026-09-20（v102 = プロフィール整理・タイマー・テーマ・Notion）

- オーナー依頼を既存アプリ改善として実装。仕様: `apps/task-calendar/specs/task-calendar-v102.md`、ADR: `docs/adr/20260920-taskare-timer-recent-sync.md`
- 一覧は所属済みグループだけ表示。編集で所属変更、グループ画面で検索・複数選択して人を追加
- 所要時間なしの再生ボタン→10〜60分、またはカウントアップ。既存running保存を拡張し、一時停止・復元・完了記録に対応
- ナイトリフレクション差別化、新テーマ3種を追加。明暗・OS追従を確認
- Notionは今日を含む10日以内に限定し、1日の失敗で全体を止めない。予定名・時刻をメモへ追加。ノート本文の送信は既存コードで確認でき、本番未反映原因は未確定
- 本番データへの書き込みは行わず、架空データのPlaywrightテスト `apps/task-calendar/tests/v102.cjs` で検証。所属追加/解除・検索フォーカス・タイマー一時停止/復元/完了・10日境界/ノート本文/予定名/失敗再送・20通りのスマホPCテーマ明暗/OS追従がPASS。操作画面4枚も確認。`node --check` と `git diff --check` PASS。本番Notion疎通とiPhone実機は未検証
- 「大切なこと」のページは「原点ノート」を提案予定。実装せず、固定の言葉・今日の1枚・振り返りを壁打ちする
- PR: https://github.com/lovesoccer4798-debug/html-apps/pull/86 （`codex/taskare-profile-timer-themes`）。最新mainを取り込み済み。マージ・本番反映は行っていない
- 初回pushのチェック: GitHub CI 2件とCloudflare Pagesは成功、競合なし。`Workers Builds: task-calendar-api` は失敗（Workerコードは今回変更なし）。本番連携の成功は断言しない

### 2026-09-15（v101 = プロフィール帳SNSリンク・本人回答リンク）

- プロフィール帳に `peopleProfiles[名前]._links` を追加し、Instagram / X / note / TikTok / その他URLを保存・表示できるようにした。`@username` やID入力は各サービスのURLへ正規化
- 人ページの読むモードに「本人に書いてもらうリンク」を追加。Firebaseログイン中に `profileRequests/{code}` を作成し、相手は `?profwrite=コード` から未ログインで回答できる
- 回答は持ち主側で `peopleProfiles[名前]._guestbook[]` に取り込み、自分で書くプロフィール本文とは別枠で表示
- Firestoreルールに `profileRequests/{code}` の `get/create/update/delete` を追加する必要があるため、`specs/task-calendar-firebase-sync.md` にルール例を追記
- `APP_VERSION`、HTMLのクエリ、Service Workerキャッシュを v101 に更新

### 2026-09-15（v100 = プロフィール検索安定化・通常予定の優先表示・ルーティン追加日制御）

- プロフィール帳一覧の検索で、入力のたびに検索欄ごと再描画していた処理を、結果カードだけ更新する形へ変更。スマホ入力中のフォーカス崩れ・カーソル飛びの原因を抑制
- 通常の予定・タスク追加/編集シートに「月カレンダーで上に優先表示する」を追加。月ビューの並びは `ルーティンの上に固定` → `通常予定/タスクの優先表示` → `通常` の順にした
- ルーティン編集で新規追加した項目は、追加した日（期間はじめが未来なら期間はじめ）以降だけに反映。既存の行削除は従来どおり、過去がある場合は昨日でカットして未来だけ止める
- `APP_VERSION`、HTMLのクエリ、Service Workerキャッシュを v100 に更新

### 2026-09-15（v99 = PC全幅カレンダー・プロフィール帳整理）

- PC幅1100px以上で、左サイドバー固定＋カレンダー全幅のレイアウトへ追加上書き。スマホPWAの480px基準・下タブは維持
- プロフィール帳一覧に、お気に入り（星）・自由グループフォルダ・検索・あかさたな絞り込みを追加。整理メタ情報は `peopleProfiles[名前]._meta` と `settings.peopleGroups` に保存し、既存のプロフィール本文と分離
- `APP_VERSION`、HTMLのクエリ、Service Workerキャッシュを v99 に更新

### 2026-09-13（v98 = ギャラリー系テーマ5種・PC向けレイアウト）

- 設定 → テーマ（配色）に、添付画像の方向性をCSSで再現した「スカイグラス」「ナイトリフレクション」「ボタニカル」「サンセットグラス」「ミニマルアート」を追加。各テーマは `data-theme="light|dark"` とOS追従の両方で色・背景レイヤーが切り替わる
- PC幅（920px以上）では同じURLのまま左側ナビ＋広いカレンダーへ切り替え。スマホPWAは既存の下タブ/480px基準を維持し、PCの月ビュー・予定表ビューだけセルを広く使えるようにした
- `APP_VERSION`、HTMLのクエリ、Service Workerキャッシュを v98 に更新

### 2026-09-13（v97 = タイマー3種追加・プロフィール帳一覧・Notion未反映日同期）

- タイマー（フォーカス）デザインに「夜空」「温泉」「森」を追加。`TIMER_STYLES` / `TIMER_ART` / `#focus[data-timer]` CSS / 横向き縮小 / focus-link色 / theme-color を追加し、APP_VERSION・Service Workerキャッシュを v97 に更新
- 下部ナビに「プロフィール」を追加。`scr-peoplebook` で `db.people`・予定の `who`・`peopleProfiles` を統合一覧化し、既存の人ページ（読む/編集モード）へ入れる導線を追加。表示ON/OFF対象にも追加
- Notion連携を「今日だけ」から「今日以前の未反映日だけ」へ拡張。送信内容の指紋を `settings.notion.syncedDays` に保存し、日記・メモ・睡眠・完了タスクなど送る中身がある日だけをまとめて upsert。設定に手動まとめ送信ボタンを追加
- `CHANGELOG.md`、`specs/task-calendar-people.md`、`specs/task-calendar-notion.md` を更新

### 2026-09-13（v1.69.0 / アプリ内 v96 = Eclipseテーマトグル）

- 画面上部のテーマボタンを、ライトでは太陽、ダークでは星空と三日月になる横長のEclipseトグルへ変更
- 切り替え時は影が横切る小さな日食アニメーションを表示し、`prefers-reduced-motion` では動きを止める
- 設定画面の「自動／ライト／ダーク」は維持。上部トグルは現在の実効テーマを基準にライト／ダークを直接往復する

### 2026-07-19（v1.29.0 = スケジュール調整第2弾・リンク予約）

- Firestore `meet/{code}` doc（ownerUid/slots/meet/status/picked/meetLink）。schedIssueLink()で発行→定型文＋URLコピー。settings.meetOffers[]で自分の発行を記録し、onSnapshot（meetWatch・5秒間隔でwatch確保）でpickedを検知→db.eventsに「打ち合わせ」作成→meetならgcalSyncEvent(ev,key,true)→meetLinkをdocへ
- 重複回避: save()にscheduleMeetSync（3秒デバウンス）→open offerのslotsからslotBusy()に該当する枠をupdateで除去
- 相手側: `?meet=code`でmeet-scrimオーバーレイ（ログイン不要・onSnapshotでopen→選択/confirmed→確定表示＋meetLinkボタン）。TDZ回避でsetTimeout(start,0)
- オーナー作業: Firestoreルールに meet コレクション許可を追加（PR本文にコピペ用）
- 新規6＋回帰44＋v43:18 PASS。アセットv44

### 2026-07-19（v1.28.0 = スケジュール調整第1弾・サイドバー・ヘルプ）

- スケジュール調整: ui.schedMode/schedSlots(max3)/schedDur(30/60/90)。renderGridに操作バー（sched-bar）＋colクリックでschedAddSlot（30分スナップ・itemsForとの重なりは拒否）・tg-schedブロック表示（タップで解除）。schedText()でSCHED_TPL_DEFAULT（settings.schedTemplateで編集可・{{候補}}置換）→schedCopy()（clipboard＋execCommandフォールバック）。ビュー離脱で自動解除
- サイドバー: `#menu-open`（三本線・appbar-left）→ side-scrim/sidebar（スケジュール調整・使い方・バックアップDL・設定）。CSSはtranslateXドロワー
- ヘルプ: `#help-scrim` に主要機能の説明8項目
- 設定: 「スケジュール調整の定型文」textarea＋リセット
- 第2弾（次回・無料でFirebase実装可）: リンク発行→相手が選択→削除/重複と同期→Meet自動発行。Firestoreに候補docs＋予約画面＋ルール更新が必要な大工事のため分割
- 新機能18＋回帰44＋既存smoke 全PASS。アセットv43。スクショ確認（サイドバー・schedバー）

### 2026-07-19（v1.27.0 = Google常時連携（Worker中継・自動更新））

- notion-worker.jsを統合Worker化: `/gcal/exchange`（code→token交換）/`/gcal/refresh`（refresh→access更新）ルート追加。env GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET（Workerはトークンを保存しない・中継のみ）。既存Notionルートは互換
- app: gcalWorkerCfg()=Notion設定のurl/secretを流用（アプリ側の追加設定ゼロ）。gcalConnect()はWorkerありでcodeフロー（access_type=offline&prompt=consent）、なしで従来implicit。`?code=`ハンドラで交換→{token,exp,refresh}保存。gcalRefreshIfNeeded()（多重呼び出しは1本化）をgcalEnsureMonth/gcalWrite/401リトライにフック。gcalCanWriteはrefresh保有でもtrue
- 設定カード: 「常時連携中（自動更新）」表示＋未移行時は「常時連携に切り替える（再連携1回）」ボタン＋手順hint
- オーナー操作: ①Workerコード貼り替え ②GOOGLE_CLIENT_ID/SECRET登録（console.cloud.google.com/apis/credentials）③アプリで再連携1回
- 新機能9（モックWorkerでcode交換・自動refresh・API再試行）＋回帰44＋Notion10 全PASS。アセットv42

### 2026-07-19（v1.26.0 = 3色追加・予定の色反転・バックアップ）

- ACCENTSにred/yellow/indigo追加（全9色・全ピッカーはACCENTS駆動なので自動反映）
- 予定の色反転: `settings.invertEvents`。renderMonthのchipでkind===eventなら`transparent bg＋borderColor＋color`＋`.mo-chip-invert`。設定にトグル
- バックアップ: `#backup-export`（Blob→aタグDL・taskCalendarBackup:2形式）/`#backup-import`（file input→JSON.parse→db入替→save＋apply*群）。復元前に自動で現在分をDL（安全弁）。`db`をconst→letに変更（復元で入替のため）
- 回答: Googleログイン＆同期ON時はFirebaseに自動バックアップ済み。手動バックアップは容量消費なし（ON/OFF不要）。②常時連携（Worker中継）は次の集中ターン
- 新機能11＋回帰44＋既存smoke 全PASS。アセットv41

### 2026-07-18（v1.25.0 = 平日/土日祝の繰り返し・D 過去を残す削除）

- 平日/土日祝: occursOnに`weekday`（月〜金かつ!isJpHoliday）/`weekend`（土日 or isJpHoliday）分岐。REPEAT_LABELに追加。f-repeat・routineItemRowの選択肢に追加。祝日は既存isJpHolidayで自動反映
- D（過去を残す）: occursOnに`repeatEnd`カットオフ（key>repeatEndで非表示、過去は残る）。deleteRoutine(r,mode) mode='keepPast'（各itemをrepeatEnd=昨日＋routineId外す・単発の今日以降は削除）/'all'（全削除）。undoスナップショット対応。#rdel-scrimの2ボタンを「今日以降だけやめる」「ぜんぶ消す」に。編集で行削除もhandleRemovedでcap（過去あり=残す/過去なし=削除）。一時停止は従来通り
- 新機能16＋回帰44＋既存smoke 全PASS。アセットv40。スクショ確認（削除ダイアログ）

### 2026-07-18（v1.24.0 = ルーティン予定型・曜日選択・月のルーティンチップ）

- C: routine.type（task/event）。routineArr/routineItems追加。passFilter/itemColor/showInMonthを`routineId`だけで判定（event対応）。routine sheetに`#r-type-seg`（setRType）＋submitで種類ごとにdb.tasks/db.eventsへ生成。renderRoutinesはeventで週ドット省略＋`.r-type-chip`、item一覧はroutineItems・repeatLabelOf
- 曜日: occursOnに`weekdays`分岐。routineItemRowに曜日チップ（月始まり）・rep='曜日で'で表示。submitでweekdays保存（未選択はdaily）。repeatLabelOfで「月火水木金」表示
- E: `db.settings.monthHideRoutines`＋showInMonthで判定。renderMonthのmo-style-segに`.mo-rt-chip`（月だけ即時トグル・一覧は不変）
- deleteRoutine/undoをtask/event両対応に。新機能12＋回帰44＋既存smds PASS。アセットv39
- ※D（削除/停止/変更で当日以前を残す＋「過去を消す？」選択）は次の集中実装。データ削除に関わるので慎重に。既存の削除ダイアログ(#rdel keep/all)が土台

### 2026-07-18（v1.23.0 = 「月」カレンダー表示ON/OFF（個別・ルーティン））

- showInMonth(it): it.ref.hideMonth または（routine task の場合）routine.hideMonth で月グリッドから除外。renderMonthのitemsに`.filter(showInMonth)`
- 個別: シートに`#opt-month`（opt-row・common）。openSheet/submit/applyEditでhideMonth読み書き（click handlerも追加）
- ルーティン: routine sheetに`#opt-r-month`。openRoutineSheet/submitでr.hideMonth。フィルタチップ挙動は不変（全ビュー隠し）と併存
- 一覧・日/週/時間/年には残る（passFilterのみ、showInMonthは月だけ）。新機能8＋回帰44＋既存smoke PASS。アセットv38
- 未実装（次）: C=ルーティンを「予定」型に / D=削除/停止/変更時に当日より前の過去データを残す＋「過去を残す？」選択。routineはtype追加＋event生成、DはrepeatEnd等でcutoff＋confirm

### 2026-07-18（v1.22.0 = お昼寝・合計睡眠・対象外月を薄く・タイマー実績反映）

- お昼寝: sleepカードにnap（分・step5）入力。rec.nap保存。sleepTotalMin=夜(bed/wake)＋nap。dur表示は合計＋内訳（夜X＋昼寝Y）。振り返りの平均睡眠・記録一覧もsleepTotalMinに
- 対象外月を薄く: `.mo-cell.is-other .mo-chip/.mdot/.mo-chip-more{opacity:.35}`
- タイマー実績反映: autoFillTimerTime刷新。db.runningにstartedAt追加。end=round5(now)、start=round5(startedAt)、dur=end-start。既存時刻も上書き（ガード削除）、超過ぶんも反映。minutesも日別(minutesDates)に。minutesOn追加しitemsForで使用、applyEditもminutes日別化
- 新機能10＋回帰44＋既存smoke 全PASS。アセットv37
- ※Git: PR #41は seamless(d114a05)前の a07745b でマージ。seamless(v36)＋今回(v37)は未mainのため新PRにまとめる

### 2026-07-18（v1.21.1 = 連日帯を隙間なく・月の余白詰め・日付入力の左寄せ）

- 月の帯を隙間なく: schedule cellを`overflow:visible`＋`padding-x:0`、grid gapを予定表2px/通常4pxに縮小。span chipはJSでinline幅・マージン制御（週端は伸ばさず角丸、中間は左右2px伸ばして接続）。is-span-*クラスは廃止しインラインstyleに
- 日付入力の左寄せ: `input[type=date]::-webkit-date-and-time-value{text-align:left}`（iOSで中央寄せ→右が空いて見えた件）
- 横スクロール発生なし（週端で伸ばさない処理）を確認。回帰44＋v36:13 全PASS。アセットv36

### 2026-07-18（v1.21.0 = 日をまたぐ予定・TimeTree風の連日帯）

- 予定に`endDate`（複数日・繰り返しなし）。eventCoversDay/eventSpan追加。itemsForで開始〜終了の各日に展開しspan情報付与（中日は時刻を出さず、複数日は終日予定のように上へソート）
- シート`#f-date-end`（event-only）。openSheet/submit/applyEditでendDate読み書き（開始日以前・繰り返し時は無効化）
- 日ビュー: tl-timeに「◯日目/全◯日」、カードに期間チップ（item-span）
- 月ビュー（予定表）: mo-chip-spanでis-span-start/mid/endの角丸制御し帯を連結風に。開始日と各週の月曜だけ名前表示、中日は帯のみ
- 新機能13＋回帰44＋既存smoke 全PASS。アセットv35。スクショ確認（旅行19-23/帰省13-15が連日帯・日ビュー3日目/5日）

### 2026-07-18（v1.20.0 = 記念日アイコン選択・上部固定ON/OFF・パッケージUI整え）

- 記念日アイコン: ICONSにheart/cake/party追加（線アイコン）。`a.icon`（既定sparkles）。シートに`#a-icon-seg`（4択・setAnnivIconSel/getAnnivIconSel）。mo-star/日バナー/一覧`.anniv-ic`で選択アイコン反映。ANNIV_ICONS/annivIconName/annivOnDay追加
- 上部固定ON/OFF: `db.settings.stickyHeader`（既定true）。applyStickyHeader()で`data-sticky`属性、CSSで`[data-sticky=off] #scr-cal .appbar/.cal-chips`をstatic化。設定「画面」に`#sticky-toggle`
- パッケージUI: 取り込み部を`.pkg-make-sub`（border-top区切り・pkg-sub-label）に整理。ラベルink2・日付left寄せ。ダークで乱れていた見た目を改善
- ③Dynamic Islandは不可（PWAはActivityKit非対応）と回答。④日跨ぎ予定は次の集中実装へ
- 新機能11＋回帰44＋既存smoke 全PASS。アセットv34

### 2026-07-18（v1.19.1 = 上部固定の修正・パッケージ編集）

- 上部固定バグ修正: `position:sticky` は親のボックス内でしか効かず、短い`.appbar`の子（`.cal-stick`）をstickyにしていたため約50pxで固定解除→「すべて・マイカレンダー」で固定でなくなっていた。親が画面全体の`#scr-cal .appbar`自体をstickyにして常時固定に。フィルタチップ`.cal-chips`も`top:var(--cal-stick-h)`（appbar高さをupdateCalStickHで計測）で真下に固定
- パッケージ編集: renderPackages刷新。各項目を種類トグル（タスク/予定）・開始/終了時刻input・名前inputで編集可、「＋項目を追加」「＋空で新規作成」。適用時は空タイトル項目を除外
- 新機能9（v34）＋回帰44＋既存smoke 全PASS。アセットv33

### 2026-07-18（v1.19.0 = パッケージ・タスク一覧）

- パッケージ: `db.packages`（SYNC_KEYS_ARRに追加）。ルーティン画面のrvSegに3つ目のタブ追加。renderPackages/pkgItemsFromDay（itemsForから日付非依存のひな型化）/applyPackage（tasks/eventsへ複製→入れた日へジャンプ）。作成は「取り込む日付」→その日のitemsForを取込、適用は各カードの日付inputで別日へ。項目の個別削除・パッケージ削除（undo）
- タスク一覧: 新画面`scr-tasklist`＋ボトムナビ6項目化（data-nav="tasks"）。renderTaskList（db.tasksを日付順、未完了/すべて切替、単発はt.doneチェック・繰り返しは代表表示、タップで該当日へ）。setScreen/renderAll/bottomnav activeに配線。bottomnavアイコンpaddingを細めに調整して6項目対応
- 新機能11＋回帰44＋既存smoke全PASS。アセットv32

### 2026-07-18（v1.18.0 = テーマ切替・上部固定・時間軸あいだ・まとめ日記・月の縁色）

- ヘッダーにテーマ切替（#theme-toggle・sun/moon/sunMoonアイコン・THEME_CYCLE auto→light→dark）。applyTheme()がupdateThemeToggle()を呼び、設定#theme-segとsyncThemeSegで双方向同期
- カレンダー上部を`.cal-stick`でsticky（appbar-top/date-row/segを包む。goal-lineは外に置きスクロール）。`#scr-cal .appbar`のpadding-topを0にして二重を回避
- 「日」の時間軸: renderDayで直前予定の終了(prevEnd)から次の開始までの空きを`.tl-gaprow`/`.tl-gap`で表示。spineは`.tl-rail::before`をsolidに
- まとめ日記「あのね。ノート」: buildDayLogCard→`db.dayLogs[key]`（SYNC_KEYS_OBJに追加・後方互換）。notionDayPayloadの日記先頭にも【あのね。ノート】で合流
- 月の縁色: itemEdgeColor(it)＝colorRules（title/whoに一致）優先→なければmonthEdge ONで黒っぽい縁。chipはinset box-shadow、dotはリング。設定に`#month-edge-toggle`＋色ルールを「人・意味で分ける（自分の画面だけ）」に説明更新。colorRulesはユーザー個人同期のみで共有相手に非影響
- notion-worker.js: NOTION_TOKEN/TC_SHARED_SECRETを.trim()（貼付けの空白・改行対策で401を起きにくく）
- 新機能9＋5分/睡眠8＋回帰44＋Notion10＋トグル3 PASS。アセットv31

### 2026-07-18（v1.16.0 = Notion連携）

- Notion連携: 日々の記録（日記＝タスク/予定の日記＋ひとことメモ、できたこと数、就寝/起床）を自分のNotion DBへ1日1ページで転記。同じ日付は上書き（upsert：日付一致でPATCH、なければPOST create）
- 中継は Cloudflare Worker（`notion-worker.js`）。Notion API はCORS非対応でブラウザ直呼び不可＋トークン秘匿が必要 → Worker が token を環境変数に保持して中継。アプリはWorker URL・合言葉・DB IDだけ持つ
- 合言葉（`X-TC-Secret` ↔ env `TC_SHARED_SECRET`）でWorker URLが漏れても勝手に書き込まれない。保存後8秒デバウンスで自動送信（無料枠にやさしく・今日の分のみ）＋手動送信ボタン
- 設定 → Notion連携（`#notion-body`）: URL・合言葉[password]・DB ID・自動送信ON/OFF。app.jsのNotionモジュール（notionCfg/notionReady/notionDayPayload/notionPush/scheduleNotionPush/renderNotionCard）。save()にscheduleNotionPush()をフック。settings.notion={url,secret,dbId,on}（追加のみ・後方互換）
- 新規10（Notion）＋回帰44 PASS。オーナー側の準備: Workerデプロイ＋環境変数、Notionでintegration作成・DB接続・プロパティ用意（名前/日付/日記/メモ/できたこと/就寝/起床）

### 2026-07-18（v1.15.0 = 日別時刻・タイマー自動反映・5分刻み・ユーザー名）

- 時刻を日別独立化: timeOn/timeEndOn（timeDates/timeEndDates優先＞master）をitemsForに反映。applyEditは繰り返し時setPerDayFieldで日別保存。表示はit.timeEnd（occurrence）へ統一。ルーティン定義の時刻=master（全日既定）、各日編集=独立
- タイマー完了で時刻自動記録: autoFillTimerTime（完了時刻5分切り上げ=終了、−totalMs=開始）をtoggleItem/completeRunningにフック。既存時刻があれば触らない
- 5分刻み: 時刻inputにstep=300、所要時間/ルーティン分にstep=5・min=5
- ユーザー名（settings.userName）＋差出人名フォールバック（senderName||userName）
- 新規13＋回帰44 PASS

### 2026-07-18（v1.14.0 = gcal重複バグ修正・スタイル変更・招待差出人/追記）

- **重複バグ修正**: gcalFetch={}後に古いgcalEventsが残り再取得でpush重複 → 月の既存を再取得前にクリア
- スタイル変更（round/square/crisp）: tokens.cssで角丸/影/線トークンを一括override＋applyStyle。既定round
- 招待: settings.senderName＋予定のinviteNote→Google eventのdescriptionに反映（件名/送信元はAPI変更不可を明記）。削除の双方向はv1.12で実装済（gcalId→DELETE）
- **次回に集中実装（大きめ）: ①タイマー完了で開始/終了時刻を自動反映（5分丸め・逆算）②タスク/ルーティンの時刻を日別独立（timeDates/timeEndDates）**。新規10＋回帰44 PASS

### 2026-07-18（v1.13.0 = 招待メール・共有コピー・トグル不具合修正）

- **不具合修正**: 予定シートの「Googleにも登録/Meet自動発行」がiOSのシート内でネイティブcheckboxが反応しづらく無反応に見えた → 自前トグル（.opt-row/.opt-toggle・click切替）に置換。ヘッドレスでは元々toggleできていたのでiOS固有と判断
- 招待メール（attendees＋sendUpdates=all）でGoogleが招待送信。詳細に「共有用にコピー」（日時/リンク/ID/パスコード・Meet/Zoomコード抽出）。混乱回避で外部「＋Meet作成」ボタン廃止（自動発行に一本化）
- 新規11＋回帰44 PASS。**オーナー: calendar.eventsスコープ追加＋再連携が前提（PR #35と同じ）**

### 2026-07-18（v1.12.0 = Googleカレンダー双方向＋Meet自動発行）

- スコープをcalendar.eventsへ。予定シートに「Googleにも登録」「Meet自動発行」（連携中のみ）。作成POST(conferenceDataVersion=1)→gcalId/hangoutLink保存、編集PATCH、削除DELETE、Undoで再作成。単発のみ・重複は表示側で統合。401/403で再連携促し
- **オーナー操作: OAuth同意画面にcalendar.eventsスコープ追加＋設定から「再連携」で書き込み許可**（spec§5）。モックでPOST/PATCH/DELETE/Meet検証・新規9＋回帰44 PASS。次: ②Notion

### 2026-07-18（v1.11.0 = ズーム固定・タイマー終了通知）

- ズーム固定: viewportにid付与＋applyZoomLockで maximum-scale=1,user-scalable=no を出し入れ。設定「画面」で固定/自由（既定=固定）。iOSの入力フォーカス時オートズームも抑制
- タイマー終了通知: finishTimer→notifyTimerDone（navigator.vibrate＋許可時 SW showNotification/Notification）。設定でON時に許可要求。**iOS制約: Vibration API非対応・音はサイレントSW依存 → 通知バナー＋PWA追加を案内**（正直に明記）
- 次: ① Google双方向＋Meet自動発行（別ターン・write scope追加要）→ ② Notion。新規9＋回帰44 PASS

### 2026-07-17（v1.10.0 = 会議リンク・日ビュー終了時刻／Notion構想）

- Q回答: gcal同期は読み込みのみ・片方向（アプリ→Googleは書かない）
- 予定に会議リンク（meetUrl）＋詳細に「会議に参加」ボタン。Meet/Zoom新規作成ショートカット（URL自動発行はwrite scope/サーバー必須のため貼り付け方式）。gcalのhangoutLinkも参加ボタン対応
- 日ビュータイムラインに終了時刻を表示（tl-start/tl-end）
- Notion連携は spec/task-calendar-notion.md に構想記載（Cloudflare Worker中継が必要＝次段階）。新規7＋回帰44 PASS

### 2026-07-17（v1.9.0 = Googleカレンダーのフィルタチップ）

- オーナー: Google連携成功。要望でチップフィルタに「Googleカレンダー」を追加（passFilterでgcalをfへ・allFilterIds/チップ条件にgcalConnected()）。チェックで表示/非表示。新規5＋回帰44 PASS

### 2026-07-17（v1.8.0 = 終了時刻・睡眠一覧・ルーティン期間・gcal URI表示）

- タスク・予定とも終了時刻（timeEnd）: シート時刻欄を開始/終了の2つに・event-only解除・grid durMin/カード/詳細を全kind対応
- 睡眠の全記録一覧を振り返りに追加（平均に加え日別bed/wake/dur）
- ルーティンにperiodStart/periodEnd（occursOnで期間ゲート・カード表示・終了は取消線）
- gcalの redirect_uri_mismatch対策: 実リダイレクトURIを設定に表示＋コピー（**オーナー操作: Cloud Consoleの承認済みリダイレクトURIにこれを完全一致で登録**）
- 新規8＋回帰44 PASS

### 2026-07-17（v1.7.0 = スワイプ崩れ修正・星アイコン化・睡眠モード）

- **重要修正**: 横スワイプのゴースト方式（left:±100%）が横方向にはみ出し、月グリッド・ボトムナビ崩れ＋UIの右ずれを引き起こしていた → ゴースト廃止・本体のみ追従＋離したらフェードで差し替え・body に overflow-x:hidden。回帰44 PASS
- 記念日の星を絵文字✨→Lucide sparkles（金色SVG）に。AI感の払拭
- 睡眠モード設定（evening/morning）で日ビューの就寝・起床の並び順を選択（sleepDurMinは両モードで正しい）。週月平均は既存の振り返りに表示済み

### 2026-07-17（v1.6.0 = 詳細ビュー・予定の繰り返し・日記・記念日改善・表示ON/OFF）

- クライアントID訂正（...2cot9cb3...）／タップ→詳細ビュー（ペンで編集・gcalは読取専用）／予定にも繰り返し（itemsForをoccursOnへ・deleteItem/del-allを配列共通化）／メモの下に日記（memo/diaryを日別perDay共通ヘルパ化）／記念日を毎年毎月単発＋月カレンダー星＋編集削除整理／設定「表示する項目」でビュー・タブのON/OFF。新規22＋回帰44 PASS（回帰はタップ=詳細に合わせ1件更新）

### 2026-07-17（v1.5.0 = 記念日・色ルール・期間メモ＋スワイプ改善）

- オーナー提供のOAuthクライアントID（797466638176-19rigs...）をfirebase-config.jsに設定 → Google連携がすぐ使える状態に
- 修正: 横スワイプを前後ページのゴースト方式にしてシームレス化（濃色の隙間解消）・時間割入場時は最上部へスクロール
- ②着手: 記念日タブ（あと◯日・◯周年・当日バナー）／色ルール定義（未作成時は例表示）／週月年のふりかえりメモ（見返しリストつき）。新規14＋回帰44 PASS
- 申し送り（未）: ホーム表示ON/OFF・説明書/FAQ・Notion連携（Workers中継）・Google書き込み双方向。TimeTreeはAPI終了で不可

### 2026-07-17（v1.4.0 = Googleカレンダー連携第1弾ほか）

- **重要**: PR #27はv1.0.0時点でマージ済みだったため、v1.1〜v1.3はPRなしでブランチに滞留していた → mainへrebaseして新PRを作成（Pagesはブランチ配信らしくオーナーには見えていた）
- Googleカレンダー連携（読み込み・spec: task-calendar-gcal.md）: リダイレクト式OAuth（CDN不使用）・readonlyスコープ・月単位取得・重複統合・読み取り専用表示。**残り（オーナー操作）: Google Cloud ConsoleでOAuthクライアント作成→TC_GCAL_CLIENT_IDに貼る（spec§4）**
- 同期エラーにコード表示（オーナー報告の「同期できない」の切り分け用。permission-deniedならFirestoreルール貼り付けで解決の見込み）・つながる横スワイプ・時間枠ボタンの余白。新規11＋回帰44 PASS

### 2026-07-17（v1.3.0 = 使用感の改善5点）

- ①時間割の日付送りでスクロール位置を維持（自動スクロールは入場時のみ）②時間枠ボタンを左下へ＋枠本体ドラッグで移動 ③本体横スワイプで日付送り（全ビュー）④「新規登録」の auth/operation-not-allowed は**コンソールでメール/パスワードのプロバイダ未有効が原因**（オーナー操作: Authentication→Sign-in method→メール/パスワードを有効化。コード修正は不要）⑤誰と自由入力に過去の名前の補完候補。新規8項目＋回帰44 PASS

### 2026-07-17（v1.2.0 = メール認証・誰と/場所・時間枠ドラッグ）

- ログイン失敗はエラーコードで auth/unauthorized-domain と確定（**オーナー操作: Firebaseコンソール→Authentication→Settings→承認済みドメインに lovesoccer4798-debug.github.io を追加**）。加えてオーナー要望のメール＋パスワードの新規登録/ログイン画面を実装（**要: コンソールでメール/パスワードのプロバイダ有効化**。承認済みドメイン設定なしでも動く）＋同期ON/OFF切替
- 予定に誰と（設定「よく会う人」からワンタップ＋自由入力）・場所・終了時刻。検索は名前・場所でもヒット、ジャンプ先は現在ビュー維持。時間割ビューはタップ→時間枠→つまみドラッグ（15分刻み）→「予定を追加」
- 新規20項目＋回帰44 PASS

### 2026-07-17（v1.1.0 = 時間割ビュー・検索・不具合2件修正）

- オーナー報告①ログイン失敗 → PWA(standalone)ではsignInWithPopupが開けないためリダイレクト方式へ自動切替＋getRedirectResult回収＋エラーコード表示（**オーナー操作: Firebaseコンソールで Google プロバイダ有効化＋承認済みドメインに lovesoccer4798-debug.github.io を追加**。アカウントはログイン時に自動作成されるのでアプリ側の新規登録は不要）②土日祝色が出ない → --tc-sat/--tc-sun の変数定義漏れを発見・追加（CSS側の参照は前からあった）
- 新機能: 時間割ビュー（「時間」タブ・1日/3日/週・既存の日週ビューは不変更）と検索（虫めがね→キーワード→年月日・曜日つき候補→デイリーへジャンプ）。新規15項目＋回帰44 PASS
- **申し送り（オーナー要望・将来対応）: 設定画面で機能ごとの表示ON/OFFを選べる仕様**（機能が増えてきたときの使いやすさ対策）。追加要望はまだある由

### 2026-07-16（v1.0.0 = Firebase Phase B・カレンダー共有）

- 招待コード式の共有カレンダーを実装（`shared/{コード}` 1ドキュメント方式・onSnapshotリアルタイム受信・3秒デバウンス送信・差分なしは書かない）。権限=編集可/閲覧専用/解除をオーナーが設定、UIとFirestoreルールの両方で強制。回帰44 PASS。**残り（オーナー操作）: Firestoreルールを仕様書§3の最終版に置き換え→スマホ2台で共有テスト**。既知の制約: 解除後も同じコードで再参加できる（完全に見せたくない場合は削除して作り直し）

### 2026-07-16（v0.9.0 = Firebase Phase A）

- オーナーのFirebaseプロジェクト（task-calendar-2312e）でGoogleログイン＋クラウド同期を実装。SDKはvendor同梱・遅延読込（ADR）。同期はドキュメント単位の後勝ち＋2.5秒デバウンス押し上げ。gitleaks誤検知対策で.gitleaks.toml追加。**残り（オーナー操作）: Auth許可ドメインにgithub.ioを追加＋Firestoreルール貼り付け→実機でログイン確認。Phase B=カレンダー共有は次**


### 2026-07-15（v0.8.0 = ビジョンボード）

- 確定仕様どおり実装（テンプレ4種＋自由配置・キャプション/ボードメモ・IndexedDB画像・1年前の今日）。新規20項目＋回帰（v2:44・マイカレンダー）PASS。Firebase共有はオーナーのFirebaseプロジェクト準備待ち


### 2026-07-15（v0.7.1＋仕様確定）

- 日付見出しを20pxに統一。土日祝色はv0.6.0（PR#24・未マージ）に実装済みを確認。SW空ファイル不具合を修正。ビジョンボード（テンプレ/自由配置2モード＋写真下メモ・今日ランダム表示なし）とFirebase共有（Googleのみ・A→B・権限は編集/閲覧専用/非表示をオーナー選択）の仕様を確定


### 2026-07-15（v0.7.0 = v6第1段階）

- マイカレンダー（上限8・チップフィルタ・擬似ルーティンチップ・設定で管理）実装。新規11項目＋回帰44 PASS。第2段階=Firebase共有、将来=API連携（Google/Notion・設定からON/OFF）は仕様書に記録済み


### 2026-07-15（v0.6.0）

- 予定表セル均等化・文字サイズ3段階・土日祝の色（祝日はJS内蔵の近似計算・外部API不使用=無料）・睡眠記録＋振り返り平均を実装。新規9項目＋回帰44 PASS。注意: PR #23は予定表/目標のpush前にマージされていたため、それらも含めて新PRへ。カレンダー分け/共有/ログイン（Firebase）はv6以降の提案として保留


### 2026-07-15（v0.5.1）

- 期間ごとの目標（日/週/月/年・タップで編集）を追加。ルーティンタブが効かない報告はデプロイ直後のキャッシュ版ズレが原因とみて、資材URLに?v=を付与（今後はズレない）。全回帰PASS


### 2026-07-15（v5系の小改善）

- 何をしたか: オーナー要望3点 — ①TimeTree風「予定表」モード（月ビュー内トグル・既存ドット表示は不変更・タスク/予定ごとの色選択つき）②週見出しの変な改行を修正 ③各シートに×ボタン（追加せず戻れる）。新規15項目＋全回帰PASS
- 次にやること: PR #23マージ後、v5=ビジョンボードの仕様書へ


### 2026-07-15（v4実装）

- 何をしたか: 確定済みv4仕様どおり**ルーティンパッケージ**を実装（4タブ目・ゆる達成・週3日既定・JSON共有・一時停止・12週履歴・振り返り連携）。アイテムは既存の繰り返しタスクに `routineId` を足す方式で、チェック／スワイプ／メモ／タイマーがそのまま使える。v4新規19項目＋全回帰（v2:44・v3:29）PASS
- 気づき: フォントの件はオーナー側で解決済み（v0.3.1の対策はそのまま残す）
- 次にやること: オーナーがPR #23（フォント対策＋v4）をマージ。v5候補=ビジョンボード（仕様書はまだ・承認待ち）


### 2026-07-15（v3.1＋v4仕様）

- 何をしたか: オーナー報告「フォント選択が切り替わらない」に対応（フォールバック強化・設定画面にプレビュー・端末にない書体へ「＊」表示。根本原因は端末の日本語書体不足で、特にiPhoneは明朝・等幅の日本語書体がない）。**v4仕様書（ルーティンパッケージ）を下書きで作成 — オーナー承認待ち。承認までは実装しない**
- 次にやること: オーナーがv4仕様書 §7 の論点4つ（4タブ化／やった日の判定／週目標の既定値／共有方式）に回答→承認→v4実装


### 2026-07-14

- 何をしたか: オーナーの依頼（日／週／月ビュー・チェックボックス完了・振り返りで自己肯定感・タスク時間のカウントダウンタイマー・ワクワクするUI/絵文字なしのシンプルアイコン）を受けて、仕様書作成→実装→手動確認まで完了。テーマカラーはオーナー指定のエメラルドグリーン `#00C896`
- 気づき・ハマりどころ:
  - タイマーは `setInterval` の減算ではなく終了時刻（タイムスタンプ）方式にした。タブが非アクティブでも実時間で正しく進む
  - `#00C896` の上の文字は白だとコントラスト不足のため、濃いティール（`--tc-accent-ink`）を採用
  - 削除は confirm ではなく「元に戻す」トースト方式（設計原則3「壊しても、戻れるようにする」）
- 次にやること: PRを作ってオーナーがレビュー→mainへマージ→Portal掲載の要否をオーナーが判断
### 2026-07-15（v3）

- 何をしたか: オーナー承認のv3を実装（仕様: `specs/task-calendar-v3.md`）。①年月ピッカー ②年ビュー（ヒートマップ）③振り返りの週／月／年切替 ④タスクメモ（繰り返しは日ごと＝日記）⑤フォント4択。**機能ごとに1コミット**（気に入らない機能だけrevertで戻せる）。データは追加フィールドのみで後方互換。v2回帰44項目＋v3新規29項目PASS
- 重要な気づき: **PR #21はv2 pushの前にマージされていた**（mainはv1+PWAのみ）。未マージのv2コミットはrebaseで新ブランチへ引き継ぎ、v2+v3をまとめて新PRに
- 次にやること: オーナーがv2+v3のPRをレビュー→マージ。v4候補=ルーティンパッケージ、v5候補=ビジョンボード（オーナー承認済みの構想、仕様書はまだ）

### 2026-07-15

- 何をしたか: オーナー支給のデザインhandoff（Turn4=ダーク/Turn5=ライト）に合わせて**v2へ全面刷新**（仕様: `specs/task-calendar-v2.md`）。設定画面（テーマ手動切替＋アクセント6色）・繰り返しタスク（毎日/毎週/毎月/毎年、削除は「この回のみ/すべて」）・「予定」（タスクと別枠）・行の左スワイプで編集/削除・フォーカス全画面タイマー（リロード復元つき）・振り返り画面を実装。Chromiumで44項目の手動確認PASS（ライト/ダーク・オフライン含む）
- 気づき・ハマりどころ:
  - Google Fonts/Material SymbolsはCDN禁止・オフラインPWAと衝突 → 端末標準フォント＋Lucideで再現（ADR: 20260715-task-calendar-v2-design）
  - 繰り返しは「ルール＋doneDates/exDates」方式（インスタンス生成せず表示時に展開）。31日開始の毎月繰り返しは存在しない月に自然と出ない
  - スワイプは縦スクロールと競合するため、横移動が優位のときだけドラッグ開始
- 次にやること: オーナーがPR #21をレビュー→マージ→Pages有効化（未の場合）

### 2026-07-14（追記）

- オーナーの追加要望「無料で使える」「PWA化」を実装。無料=GitHub Pages（静的・サーバー不要）。PWAはmanifest＋Service Worker（ページはネット優先・資材はキャッシュ優先＋裏で更新）。SWのスコープは `apps/task-calendar/` 内のみで他アプリに影響しない。オフラインでの再訪起動をChromiumで確認済み。**残り: オーナーがPRをマージ→リポジトリのPagesが未有効なら Settings→Pages で有効化**

### 2026-12-19 v111
既存の配色テーマにすりガラス5種を追加。昼夜切替と選択中のナビの装飾もこの5種に限定する。
実装済み。tests/v111.cjs で320・390・1440px、明暗とOS追従（暗）、保存と既存テーマ復帰を確認。実機・公開は未実施。

### 2026-12-19 v112
すりガラスの昼夜切替に、小鳥を残してリス・ひつじ・トイプードルを選べる設定を追加。
実装済み。tests/v111.cjs を拡張し、4種の選択・昼夜・再読込後の保持と従来の45通りをChromeで確認。新SVG3点をPWAキャッシュに登録。公開・実機確認は未実施。
トイプードルのみグレーに変更。昼夜の画像を確認し、45通りの回帰テストも再度成功。GitHubでBuddyのPR #94のマージを確認。
v111・v112をまとめて[PR #95](https://github.com/lovesoccer4798-debug/html-apps/pull/95)を作成。マージはオーナー判断。今後のPR作成方針は docs/git-workflow.md に記録。

### 2026-12-19 デザイン設定の整理案（未承認・未実装）
PR #95マージ済み。配色27種類を確認。配色側の角丸上書きがスタイル差を弱める。TaskARE内の見た目設定の拡張として提案。NESTのPhase変更なし。
設定から専用画面を開き、お気に入り・プレビュー・項目別の選択を配置。配色はカテゴリ別、単色系は色見本にまとめる。昼夜切替は動物4種、太陽と月、白黒すりガラス、配色連動を全配色で選択可能に。形はまる・カクカク・角＋枠線を配色より優先。絵文字の3枠に明暗モード・切替外観・配色・形・アクセント・フォントを一括保存する案。オーナー確認後に仕様化する。

### 2026-12-19 v113 着せ替え
専用画面・5件・設定と長押しの3案を承認済み。上記提案の3枠を5枠に更新。既存TaskARE内で実装。
実装済み。設定 → 見た目・表示 → デザイン・着せ替え。保存対象は[ADR](../../docs/adr/20261219-taskare-design-favorites.md)参照。未指定時のスイッチはすりガラスで小鳥、その他で白黒。Chrome隔離テスト v113（27配色×明暗×3形状の月セル・設定3幅・5件保存/上書き/削除・マウスとタッチ長押し・自動追従）、offline、v111、v106、v105成功。配色選択後の再絞り込みとくっきりの枠を修正して再確認。実機・本番は未確認。

### 2026-12-19 v114
画像5配色のTimeTree風・時刻表示と年月フォント、日程調整のタップ位置を修正。Notion送信は日表示と設定先頭の両方、場所集計は予定・タスクの両方で承認済み。
小サイズで14:00タップが12:00になる事象を再現。実描画高で補正し、実目盛りで3サイズ×3時刻、予定枠の移動・伸縮を確認。TimeTree風の背景、時刻、年月フォントを明暗・スマホ・PCで検証。場所は今日までの保存済み予定・タスクを対象に件数と日数を表示。Notionは模擬送信のみ。tests/v114.cjs を連続2回、v102・v107・v108・v113・offline も実行。実機は未確認。

## 2026-12-19 v115
[予定の再利用](../../apps/task-calendar/specs/task-calendar-repeat.md)と週線・昼夜配色の調整に着手。曜日指定の期間と件数確認、入力済み欄を保った補完はオーナー確認済み。

v115実装完了。[PR #98](https://github.com/lovesoccer4798-debug/html-apps/pull/98)を作成。Chromeで tests/v115.cjs・v114.cjs・v113.cjs・offline.cjs 通過。入力中の読み、2件以上の履歴、個別と曜日指定の合算・過去日除外・取り消し、27配色×昼夜×3形状を確認。iPhone実機で日本語変換中のタップと日付ピッカーは未確認。読みの制約は[ADR](../../docs/adr/20261219-taskare-title-reading.md)を参照。

## 2026-12-19 v116
既存の複数月コピーをタスクへ拡張。写真の見出し、下部ナビ、アクセントに連動するすりガラス配色を調整。

v116 実装完了。ブランチ codex/taskare-glass-navigation。Chromeで v116・v115・v114・v113・offline が通過。28配色×昼夜×3形状、写真5配色の3つの月表示、タスク複製・取り消し、スワイプ時にのみ削除ボタンが見えることを確認。iPhone実機の描画は未確認。

## 2026-12-20 v117
前日の合意に沿い、既存の表示・着せ替え・ルーティン一覧を拡張。見出しとフィルターの背景、ナビアイコン5種、期間終了後の表示を調整する。

v117 実装完了。codex/taskare-header-routines。Chromeで tests/v117.cjs、v116、v115、v114、v113、offline が通過。28配色の昼夜と固定3設定、5種類のアイコンとお気に入り復元、ルーティンの期間境界・終了週の履歴・延長を確認。初期設定でルーティンが非表示なので、テスト用データで表示を有効にした。実機のSafariでヘッダーとスクロールの見え方は未確認。

## 2026-12-20 v118
既存の着せ替え・プロフィール帳・日程調整を拡張。友達の回答は既存のmeetの一回限りの回答枠を人数分用意する。新たな外部サービスや権限変更は行わない。

v118 実装完了。codex/taskare-glass-and-friends。Chromeで v118・v117・v116・v115・v114・v113・v108・offline が通過。tests/friend-poll.cjs は Java 21 と Firestore Emulator（FIRESTORE_EMULATOR_JAR または ~/.cache/firebase/emulators/cloud-firestore-emulator-v1.20.2.jar）、同梱SDKで実行。主催者と匿名3画面、同時送信の競合・15人枠・同名・締切・予定登録・プロフィール回答の取り込みを検証。本番のFirebaseルールとiPhone実機は未確認。既存のmeetルールを利用し、新しいWorkerや権限のデプロイは行わない。

## 2026-12-20 v119
既存の日程調整・記念日・月表示・プロフィール帳の拡張。友達の備考、120分と上限つき自由枠、記念日フォルダ、時間指定の反転、端末内の写真と6種のアイコンを追加する。ロードマップと外部権限の変更はなし。

v119 実装完了。codex/taskare-poll-and-keepsakes。Chromeで v119・v118・v117・v116・v115・v114・v113・v108・v106・offline を確認。自由枠の上限、日末・重複、分類の移動と解除、昼夜・時間指定、写真の再読込・保存失敗・頭文字への復帰、6種のオフライン表示を検証。Firestoreエミュレーターで友達の備考と5時間の予定登録、予約Worker・通知クライアントの21テストとローカルWorkerランタイムの1テストが通過。iPhone実機・本番でのリンク発行やメール送信は未確認。友達調整は既存ルールを使用。自動案内リンクで3時間を超える場合のみ、別途予約Workerの更新が必要。今回はPRまでで本番デプロイなし。

## 2026-12-20 v120
友達調整の発行・コピーと戻る操作、Buddy送信、同梱の使い方を修正。既存の端末内FAQによる短い応答と、本人同意が必要なAI回答を区別。新しいAI接続や日記送信は行わない。

v120 実装完了。codex/taskare-link-buddy-guide。友達調整は保存後の再読み込みを不要にし、発行待ちの再表示・案内文とURLのコピー・手動選択・戻ると履歴を検証。Buddyは端末内返信とAIを分離し、本人認証待ちを含めた送信のタイムアウト、入力保持、同意、無料上限、使い方49項目の検索を確認。Chromeで friend-poll（Firestoreエミュレーター）、buddy（モック）、offline、v119、v118、v114、v108 が通過。BuddyのWorker単体・ランタイム6件通過。公開先はアプリのOriginからのOPTIONSに200で応答。iPhoneの報告事象そのものと本番の本人認証・AI生成・実リンク発行は未確認。課金設定・Worker・Firebaseルール変更なし。音声日記の連携は相談のみ。将来検討する場合は本人認証、日付と本文の確認、追記と上書きの区別、無料条件を先に決める。

### 2026-12-21　v121
- [x] 春夏秋冬と風林火山の昼夜8組（WebP計約2.9 MiB）と集中タイマー4種を追加。iPhone版の相談は将来の検討用メモに残す。公開・契約・ロードマップ変更は行わない。
- [x] [将来のiPhone版と費用](../../apps/task-calendar/specs/task-calendar-ios-plan.md)をREADMEから参照可能にした。無料試作、配布の年会費、音声・同期などの従量費を分けて記録。
- [x] Chromeで tests/v121.cjs（昼夜、端末連動、設定保存、320×568・390×844・844×390、停止・終了・動きの抑制）、offline、v113〜119、v106、buddy、friend-poll が成功。v121ではOS設定を変えた後、アニメーション停止の反映を待って確認。
- [ ] PRレビュー後、実機のSafariとホーム画面版で背景、セーフエリア、ブラー、アニメーションの負荷を確認する。

### 2026-12-21　v122
- [x] 既存の着せ替え、横画面、日程調整の自由枠、プロフィール帳を拡張。思い出シェアカレンダーは現状の使い方と制限を確認。
- [x] v122の背景切替は経過区間を計算し、時刻ごとの保存やクラウド書込を不要にした。星とピンは独立。本名はプロフィールのみに追加。
- [x] Chromeで v122・v121・v119〜113・v106・v102・offline・buddy・friend-poll・memories が成功。Buddyの検索テストで見つけた「プロフ」の表記を「プロフィール帳」に直し再検証。横画面は568×320、667×375、844×390、932×430で全17タイマーを確認。
- [ ] iPhone実機の横向き、復帰時の切替、本番の思い出写真の保存・参加者権限は未検証。思い出は通信を遮断したサンプルで確認。Firestoreの設定は変更していない。

### 2026-12-21　v123
- [着手] 日程調整の自由枠をタッチで伸縮・移動できるようにする。家計簿は新しい機能領域のため、公式情報を調べて分類案と保存範囲を確認。
- [承認] TaskARE内に独立した「家計簿」を追加する。入力・専用カレンダー・月別レポート・予算・カテゴリ管理・ナビ表示設定。端末内保存。仕様は specs/task-calendar-ledger.md。
- [x] 自由枠はタップで作成、左右の丸で開始・終了、中央の上下ドラッグで移動。15分刻み・当日内・重複防止・キャンセルと、定型文に調整後の時刻を使うことを確認。
- [x] 家計簿は専用の localStorage に保存。支出・収入・日付・金額・メモ・アイコン付きカテゴリ、月間カレンダーと日別明細、月別レポート、月・カテゴリ別の予算、下部ナビの表示設定を実装。通常のバックアップ・クラウド同期には含めない。判断は docs/adr/20261221-task-calendar-ledger-storage.md に記録。
- [x] 隔離したChromeで tests/ の v123・ledger・offline・v122・v121・v119〜v113・v106・v102・buddy・friend-poll・memories が成功。スマホ幅のタッチ入力、PC、明暗、保存エラー、再読み込み、月遷移、非表示時のアクセスを検証。架空の明細のみ使用。
- [ ] PRレビュー後に実機のSafariとホーム画面版で自由枠の指操作、金額入力と保存を確認。既存の他社家計簿からの移行やアカウントごとの分離は対象外。デプロイ・マージは未実施。

### v126 光の粒
- [x] 着せ替えとタイマーを拡張し、明暗と横画面を確認。既存の配色・タイマーIDに統合。追加の通信や保存領域なし。Chromeで v126、v121、v122、offline、v113、v117、v118 を検証。実機での電池消費と描画速度は未確認。

### v127　同期容量の保護
容量と警告、任意の分割保存、新規クラウド控えの循環を実装。隔離環境で2端末間の同期、破損拒否、世代交代、新旧の控え、オフライン起動を検証。実データの変更と公開は対象外。

### v128　原点ノート・長文・プロフ帳と記念日
保存と同期の保護、長文送信、着せ替えと複数選択を隔離検証。実データと本番サービスは変更しない。Chromeとエミュレータでv128、origin、v124、vault-rules、offline、friend-poll、v108、v119、v123を確認。Notionは模擬APIのみ。

### v129　プロフ編集と同期確認
比較通知の反復と別項目の競合を再現し、ダミー記録で修正を確認。v124とvault-rulesで通知、別項目結合、個別選択、削除保護、分割保存を検証。本番データの変更なし。

### v130　プロフ帳の操作欄
幅320・390・1024・1440pxの配置と検索時の複数選択を確認。v128、offline、v119通過。個人利用の試算では同期対象上限とFirestore無料枠を区別。日本語1文字3バイト、30日で計算。同期方式の変更なし。

### v131 表示の整理と自分との約束

- 既存の表示設定、振り返り、人物候補の拡張。仕様は task-calendar-personal-start.md。
- v131・v124・vault-rules・v128・offline・origin・v115・v126 を隔離環境で確認。新規課金や本番変更なし。実機と本番の権限設定は未検証。
- 本人用の同期データは管理権限から読み取り可能。共用ブラウザに記録が残る。共有写真のメンバー制限と招待時の書き込み範囲、公開リンクの扱いを友人への展開前に確認する。

### v132 表示と話し方、初回同期の保護

- task-calendar-personal-start.md を更新。既存機能の改善と隔離試験に限定。
- v132、v131、v126、v124、vault-rules、offline、buddy、v128、private-envelope に合格。スマホ幅の銀河とサイドメニュー、蛍の小径を目視確認。
- 次回は鍵の引継ぎ・復旧方法、容量と世代保護、共有権限を確認。既存の記録・ルール・本番は未変更。

### v133 少人数の試用と端末内の連携

- task-calendar-friends.md に範囲を記録。共有権限、端末の通知補助、日記書き出しの改善。
- 共有と写真をメンバーに限定するルールをエミュレータで確認。端末の編集と共有の競合、本人用控え、日記の範囲・長文、通知ファイルを検証。v133、vault-rules、memories、v132、v124、offline、v102、v128、reminder-client が合格。
- 本番未変更。新ルール反映とiPhone実機の確認は別途。本人用の管理者閲覧対策、複数人用Web PushとNotion OAuthは未完了。

### v134 複数月コピーの項目選択

- task-calendar-repeat.md を更新。予定・タスク共通で反映前の項目選択を追加。
- v134・v115・v116 に合格。v116 の着せ替えテストはカテゴリ順に依存しないよう修正。実機未確認。

### v135 月の予定選択・記念日・配色
月表示の個人予定を名前・期間で選択。非表示と外部連携を除外し、控え作成と変更検出後に保存。記念日は複数人のプロフと相互参照。白文字は予定・タスク単位。隔離したブラウザの tests/v135.cjs で検証。

### v136 Googleカレンダーの手動照合
設定から期間指定して追加・Google側のみ削除。tests/v136.cjs でページ送り、再照合、重複、招待除外、変更・通信失敗時の停止を確認。実API未使用。

### v137 デザインシステム
既存の配色選択に10種追加。v137で昼夜・保存・表示幅、v113とv116で形状とお気に入り、offlineでオフラインを確認。新規外部通信なし。

### v138 Google Four Colors と専用スタイル
systemUI は初期オフ。設定と着せ替えのお気に入りに保存。配色変更で再評価。v138で11種の昼夜・保存・通常形状への復帰を確認。

### v139 プロフと共有リンク・4色テーマ
端末内画像の拡大、プロフ直接作成、新規公開リンクの保護、ヘッダーと時間欄の背景を調整。
隔離したChromeで v139・v119・v128・offline が通過。実機確認は未実施。

### v140 写真の切り抜きと暗号化の隔離検証
既存のプロフ編集と本人同期の保護の範囲。端末での切り抜きと、別端末復旧・容量の検証を行う。本番への鍵導入、移行は行わない。

### v141 タイマーと本人同期の引き継ぎ試験
デザインシステム11種類の残量表示と、別端末での照合・旧版書込の隔離を検証。実データの移行は含めない。

### 本人同期の暗号化・第3段階
ローカルのFirestoreエミュレータに限り、隔離領域への移行と旧版停止、復号、競合と履歴保護を検証。本番と端末の既存記録を操作しない。
通常・試験用の両ルールがエミュレータで通過。次は復旧コードの保管と端末鍵。試験用ルールの公開は禁止。詳細は docs/adr/20261229-task-calendar-recovery-trial.md。

### v142 ルーティン整理・バディと暗号化第4段階
月の選択での回別除外、バディのピンチ、隔離した端末鍵の復旧試験を実施。実データ・本番ルール・課金は変更しない。
v142・v135・buddy・offline・private-device・private-snapshot・vault-rules --private-trial が隔離環境で通過。次は第5段階。iPhone実機は未確認。

### v143 家計簿・暗号化第5段階
月間明細の日付移動・頻用メモの候補と、隔離環境での容量・通信断試験。実データと本番ルールは変更しない。
ledger・offline・v143・private-budget・private-device・private-snapshot が通過。次は未送信時の継続編集と世代管理を含む第6段階の統合検証。

### v144 家計簿ヘッダー・明細整理と暗号化の総合試験
家計簿でテーマ切替と年月までの固定、選択および右スワイプでの削除に対応。隔離環境で本人記録の復元と切り戻しを検証する。
v144・ledger・v143・offline・v124・v128・private-envelope・private-snapshot・private-device・private-budget・private-restore・private-webkit・vault-rules（通常／試験用）通過。次は[第6段階の残項目](../../docs/adr/20261229-task-calendar-recovery-trial.md)のiPhone実機と容量・世代運用。実データの移行・公開なし。

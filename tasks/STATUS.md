# STATUS — 現在地スナップショット

> **このファイルはワークスペースの「現在地」を示す最重要ファイル。**
> どのAI・どのセッションでも、作業を終えるときに必ず更新すること（`AGENTS.md` 参照）。
> 詳細は書かない — このファイルは薄い索引に保ち、詳細は各タスクファイルの作業ログに書く。

- **最終更新**: 2026-12-30
- **TaskARE v144**　家計簿のテーマ切替・ヘッダー固定・明細整理を実装。[暗号化第6段階](../docs/adr/20261229-task-calendar-recovery-trial.md)はChromeで復元・切り戻し、MacのWebKitで復号・結合を確認。iPhone実機・容量実測・暗号化版の世代循環は未確認。本番移行なし。
- **TaskARE v143**　家計簿の月間明細・メモ候補と[暗号化第5段階](../docs/adr/20261229-task-calendar-recovery-trial.md)の停止・再送試験が通過。実測と実機検証は未実施。
- **TaskARE v142**　月のルーティン整理・バディのピンチ・[第4段階の端末鍵試験](../docs/adr/20261229-task-calendar-recovery-trial.md)を確認。次は無料枠と世代・通信断。運用方針はアプリREADME参照。
- **TaskARE 暗号化 第3段階**　[Firestore隔離試験](../docs/adr/20261229-task-calendar-recovery-trial.md)で競合・本人制限・旧控えを確認。次は復旧コードと端末鍵。実運用は未変更。
- **TaskARE v141**　タイマーを6ジャンル31種類に整理。[引き継ぎ試験](../docs/adr/20261229-task-calendar-recovery-trial.md)で別端末照合と世代保護を検証。次はクラウド側の隔離試験。
- **TaskARE v140**　写真の切り抜きと[暗号化の復旧試験](../docs/adr/20261229-task-calendar-recovery-trial.md)が完了。本人同期は現行のまま。次は旧端末との分離と復旧コード保管確認。
- **TaskARE v139**　プロフ直接作成・画像拡大・公開リンク保護・4色テーマを検証。次はiPhone実機確認。
- **TaskARE v138**　[Google Four Colorsと専用UI](../apps/task-calendar/specs/task-calendar-design-styles.md)を追加。11種の昼夜・通常スタイルへの復帰を確認。次はiPhone実機でタップ感を確認。
- **TaskARE v137**　[配色デザイン](../apps/task-calendar/specs/task-calendar-design-styles.md)にデザインシステム10種を追加。昼夜の表示とオフラインを確認。次はiPhone実機の見え方を確認。
- **TaskARE v136**　[Googleの手動照合](../apps/task-calendar/specs/task-calendar-gcal-sync-rules.md)を追加。模擬APIで検証。実アカウントの変更・ルール変更なし。次は実機で照合のみ確認。
- **TaskARE v135**　月の「選択」、記念日と複数プロフのリンク、月表示の個別白文字を追加。次は実機で日付選択と戻る動線を確認。Firestoreルール変更なし。
- **TaskARE v134**　[複数月コピー](../apps/task-calendar/specs/task-calendar-repeat.md)で項目選択と優先表示に対応。v133 はマージ・ルール反映済みと本人確認。セキュリティの続きは12月26日以降に再相談。
- **TaskARE v133**　[共有の参加確認と端末での連携](../apps/task-calendar/specs/task-calendar-friends.md)を隔離検証。新ルールは未公開。本人用クラウドの暗号化、iPhone実機の通知、Notion OAuthは未対応。
- **TaskARE v132**　光の粒・表示整理・同名検索・話し方と[新規同期の確認](../docs/adr/20261223-task-calendar-private-sync.md)を隔離検証。本文暗号化は試験のみ。実機・本番は未確認。
- **TaskARE v131**　[表示整理・振り返り・人物検索](../apps/task-calendar/specs/task-calendar-personal-start.md)。隔離検証済み。公開・実機・本番権限は未確認。試用拡大前に共有権限を要確認。
- **TaskARE v130**　[プロフ帳の操作欄](../apps/task-calendar/specs/task-calendar-people.md)。スマホ・PC幅で選択と名前一覧の分離を確認。実機と公開は未確認。
- **TaskARE v129**　[プロフ編集時の同期確認](../docs/adr/20261222-task-calendar-profile-review.md)。通知の反復を再現し、分割保存と2端末の編集を隔離検証。公開と実機確認は未実施。
- **TaskARE v128**　原点ノートの保護、[日記の本文保存](../docs/adr/20261222-task-calendar-diary-archive.md)、プロフ帳と一括整理を隔離検証。実機と本番Workerの更新・確認は未実施。
- **TaskARE v127**　[分割保存と世代管理](../docs/adr/20261222-task-calendar-vault-capacity.md)。隔離検証済み。実機・本番ルール更新・切り替えは未実施。
- **TaskARE v126**　[光の粒](../apps/task-calendar/specs/task-calendar-design-styles.md)。背景5種とタイマー3種を追加。明暗・横画面・オフラインを検証。実機確認と公開は未実施。
- **TaskARE v123**　[自由枠のタッチ調整](../apps/task-calendar/specs/task-calendar-scheduling-mail.md)と[端末内の家計簿](../apps/task-calendar/specs/task-calendar-ledger.md)を追加。Chromeで操作・月別集計・オフライン保存を確認。[PR](https://github.com/lovesoccer4798-debug/html-apps/pulls?q=is%3Apr+head%3Acodex%2Ftaskare-mobile-slots)のレビューとiPhone実機での確認が残る。
- **TaskARE v122**: [背景の自動切り替えと横向き](../apps/task-calendar/specs/task-calendar-design-styles.md)、[PC自由枠](../apps/task-calendar/specs/task-calendar-scheduling-mail.md)、[本名とピン](../apps/task-calendar/specs/task-calendar-people.md)を追加。[思い出の使い方](../apps/task-calendar/README.md#思い出シェアカレンダーの使い方)を記録。[PR #105](https://github.com/lovesoccer4798-debug/html-apps/pull/105)をマージ済み。iPhone実機と本番の写真権限は確認待ち。
- **TaskARE v121**: [昼夜8配色とタイマー4種](../apps/task-calendar/specs/task-calendar-design-styles.md)を追加。Chromeでオフラインを含め検証。[PR #104](https://github.com/lovesoccer4798-debug/html-apps/pull/104)マージ済み。iPhone実機は未確認。[アプリ化と費用](../apps/task-calendar/specs/task-calendar-ios-plan.md)は構想メモ。契約・実装は保留。
- **TaskARE v120**: [友達調整の発行・コピー・戻る](../apps/task-calendar/specs/task-calendar-scheduling-mail.md)、[Buddyの送信・端末内応答](../apps/task-calendar/specs/task-calendar-buddy.md)、[使い方](../apps/task-calendar/README.md)を更新。[PR #103](https://github.com/lovesoccer4798-debug/html-apps/pull/103)マージ済み。次はiPhoneでの発行・本人のAI回答を確認。ChatGPTへの日記連携は相談のみ。
- **TaskARE v119**: [日程調整の備考と自由枠](../apps/task-calendar/specs/task-calendar-scheduling-mail.md)、[記念日フォルダ](../apps/task-calendar/specs/task-calendar-v106.md)、[時間指定の色](../apps/task-calendar/specs/task-calendar-design-styles.md)、[プロフの写真と6種](../apps/task-calendar/specs/task-calendar-people.md)を実装。[PR #102](https://github.com/lovesoccer4798-debug/html-apps/pull/102)マージ済み。自動案内で3時間超を使うには別途予約Workerの更新が必要。実機と本番は未検証。
- **TaskARE v118**: [友達と調整](../apps/task-calendar/specs/task-calendar-scheduling-mail.md)・[カードの質感](../apps/task-calendar/specs/task-calendar-design-styles.md)・[プロフィール](../apps/task-calendar/specs/task-calendar-people.md)を実装。[PR #101](https://github.com/lovesoccer4798-debug/html-apps/pull/101)マージ済み。ChromeとFirestoreエミュレーターで検証。本番ルール・実機は未確認。
- **TaskARE v117**: [見出しと下部ナビのアイコン](../apps/task-calendar/specs/task-calendar-design-styles.md)、[終了済みルーティン](../apps/task-calendar/specs/task-calendar-v4.md)を実装。Chromeで検証済み。[PR #100](https://github.com/lovesoccer4798-debug/html-apps/pull/100)マージ済み。iPhone実機の固定表示は未確認。
- **TaskARE v116**: [タスクの複数月コピー](../apps/task-calendar/specs/task-calendar-repeat.md)・[下部ナビと水彩ガラス](../apps/task-calendar/specs/task-calendar-design-styles.md)・写真5配色の見出しを実装。[PR #99](https://github.com/lovesoccer4798-debug/html-apps/pull/99)マージ済み。Chrome検証済み。iPhoneで下部ナビとガラスの描画は未確認。
- **TaskARE v115**: [予定の再利用](../apps/task-calendar/specs/task-calendar-repeat.md)、全配色の週線、昼夜固定3種の修正と星の追加を実装。[PR #98](https://github.com/lovesoccer4798-debug/html-apps/pull/98)マージ済み。Chrome検証済み。次はiPhoneの変換中入力と日付指定を実機確認。
- **TaskARE v114**: 画像5配色・年月フォント・日程調整の座標を修正。Notion手動送信2か所、[場所から振り返る](../apps/task-calendar/specs/task-calendar-places.md)を追加。Chromeで確認済み。[PR #97](https://github.com/lovesoccer4798-debug/html-apps/pull/97)マージ済み。iPhone実機と実Notion送信は未確認。
- **TaskARE v113**: [着せ替え](../apps/task-calendar/specs/task-calendar-design-styles.md)実装済み。専用画面・6分類・7スイッチ・3スタイル・お気に入り5件。Chromeで162通り、長押し、OS追従、オフラインを検証。[PR #96](https://github.com/lovesoccer4798-debug/html-apps/pull/96)マージ済み。iPhone実機は未確認。
- **TaskARE v112**: すりガラスの昼夜切替に動物4種の選択設定を追加。トイプードルはグレー。Chromeで昼夜・保存・既存テーマ復帰を確認。[PR #95](https://github.com/lovesoccer4798-debug/html-apps/pull/95)マージ済み。iPhone実機は未確認。
- **TaskARE v111**: [すりガラス5種](../apps/task-calendar/specs/task-calendar-design-styles.md)を作業ブランチで実装。Chromeで45通りと保存・切替を確認。PR #95マージ済み。
- **TaskARE現在地**: PR #93マージ済み。承認済みBuddyの[PR #94](https://github.com/lovesoccer4798-debug/html-apps/pull/94)マージ済み。かわいい3種類・自作透過画像・移動・名前/呼ばれ方/口調・FAQ・無料限定対話。初期OFF。NEST Phaseは変更しない。
- **公開状況**: Buddy独立WorkerをFree契約確認後に公開済み。課金設定・既存Worker・秘密情報の変更なし。フロントはPRマージ後に反映。公開先・再公開/停止手順は[運用記録](../apps/task-calendar/buddy-worker/README.md)。
- **検証**: Buddy単体5件＋SQLite runtime 1件、320/390/1440幅・明暗・同意/ログアウト・画像・ドラッグ等の隔離ブラウザー成功。既存自動案内単体18件とv108ブラウザー回帰も成功。公開先401/403確認。実AIの日本語回答は未確認（会話テストはモック）、本人ログインで反映後に確認する。
- **運用**: 既存の無料運用条件・料金プラン・秘密設定・送信上限は変更しない。過去の公開準備履歴は[タスクログ](in-progress/20260714-task-calendar.md)参照。通知サーバー未設定・iPhone実機未確認は継続。

## ワークスペース全体の状態

Workspace v1.0.0 リリース済み。**NEST Phase 0〜7が完了、Phase 9「生きた地図」が実証中**（残りはPhase 8「巣立ちの準備」）。人間向けの入口が Handbook（生きた地図）に一本化され、迎える=Portal／帰る=Handbook／跳ぶ=Dashboard の3ホーム体制になった。実証の計画は `docs/reviews/phase-9.md` 参照。

## プロジェクト索引

| アプリ | 状態 | 一言メモ |
|---|---|---|
| 🏠 [Portal](../apps/portal/README.md) | 🐦 そだち | NEST初のアプリ。玄関＋Dashboard（v1.5.0 — 3ホーム再定義を反映） |
| [Creator Studio](../apps/creator-studio/README.md) | 🐦 そだち | 素材から各AIへ渡すベンダー中立プロンプトを生成（Phase 7・v1.0） |
| [Task Calendar](../apps/task-calendar/README.md) | 🐣 ひな | 個人用タスクカレンダー・PWA。v110 Buddy実装・無料限定サーバー公開済み、PR #94レビュー待ち |

（Handbookはアプリではなく `docs/` の一部。入口は [Handbook表紙](../docs/README.md)）

## 進行中のタスク

- [Handbook実証フェーズ — 開始チェックリストと終了条件](in-progress/20260714-handbook-validation.md)（主担当: オーナー。実証の正本はこのファイル）
- [Task Calendar v1](in-progress/20260714-task-calendar.md)（PR #93マージ済み、v110 Buddy PR #94レビュー待ち。Portal掲載の要否はオーナー判断）

## 次にやるべきこと

1. **[実証開始チェックリスト](in-progress/20260714-handbook-validation.md)を上から進める**（PR→mainマージ→Pages有効化→NotebookLM同期→質問検収5問→実証開始宣言→7日間の実運用）
2. **Creator Studioを実運用で育てる**（実証終了条件の1つ: 5回以上の実戦使用）
3. **初見ユーザーテスト**（実証終了条件の1つ。知り合いに渡して10分観察）
4. **実証ログを1日1〜3分つける**（チェックリスト内の表。7日後のレビュー材料）
5. 終了条件6つがすべて揃ったら**Phase 9正式採用**（roadmap✅・品質パネル「正式採用」・タスクをdoneへ）
6. 保留のオーナー判断: Phase 8の着手時期／アプリ単位のタグ運用の要否／CHANGELOG `[Unreleased]` のv1.1.0繰り上げ（リリースを切る好機）

## 注意点・申し送り

- **思い出シェアカレンダー（v87）はFirebaseのルール追加が必要**。`shared/{calId}/photos/{photoId}` に read/write の許可を足さないと写真の保存だけが失敗する（正本: `apps/task-calendar/specs/task-calendar-memories.md`）。写真はCloud Storageではなく Firestore に入れているので、Blaze（従量課金）への切り替えは不要

- **鮮度情報の正本はHandbook品質パネルへ移設**（NotebookLM同期日はSTATUSではなく[Handbook表紙](../docs/README.md)の品質パネルに記録する。ADR: 20260714-handbook-living-map）
- **Phase 7のレビュー記録（docs/reviews/phase-7.md）が未作成**。遡って書くか欠番として扱うかはオーナー判断（reviews/READMEに注記済み）
- 価値判断は `docs/philosophy/brand-book.md`（憲法）と `design-principles.md`（定規）が最上位（AGENTS.md §1に明記済み）
- Journeyの個人進捗はこのSTATUSに一行で記録する方式（例: `Journey: Level 3`）。専用ファイルは作らない
- 新しいAIツール導入時: スタブ追加＋ `docs/ai-tools.md` 更新／新スタック採用時: `docs/coding-standards.md` 追記
- LICENSE は MIT を仮採用中。本格公開前に要確認
- クラウドセッションからタグはpush不可。タグ・リリースはGitHubのReleases画面から（`docs/ai-tools.md` 参照）

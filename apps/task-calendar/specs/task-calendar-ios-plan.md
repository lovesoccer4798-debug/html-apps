# TaskAREをiPhoneアプリにするときに読み返すメモ

2026年12月21日記録。2027年に着手を検討するときの相談メモ。公開日、技術選定、課金、開発順は未決定。今はWeb版を使い続け、Cloudflareへの新規登録は保留する。

## 守りたい体験

**「自分に、いちばん近い味方を。」** たくさんこなせた日も、何もできなかった日も、自分と向き合える場所にする。予定を整理し、集中する時間を守り、今日の言葉を残す。相棒には、自分のペースに戻る手助けをしてほしい。人とつながる機能は、自分で開いたときだけ見える位置に置く。

例えば夜、ノートのマイクに向かって「今日はな、ほんまはしんどかったんやけど、ちょっとだけ歩けたんよ」と話す。方言や言い回しはそのまま、段落と句読点を整えた下書きが出てくる。本人が読み返し、残したい形で保存する。今日の予定や一緒にいた人の情報は、本人が選んだ分だけ使う。

## いくら用意するか

手元のMacとiPhoneが開発環境に対応し、自分で開発・運用して無料配信する前提。機材購入、外注、人件費、既存の契約、税・為替差は別。ドル換算は予算比較用に1ドル150円で仮置き。**最初の目安は年1万5千円。試作だけなら追加0円から。** 価格は申込画面が優先。

| どこまで進めるか | 費用が発生する時点 | 初年度の追加費用の目安 |
| --- | --- | ---: |
| Web版の整理、Xcodeで基本画面と自分の端末を使った試作 | 無料のApple Accountで可能な範囲。高度な権限には制限あり | 0円 |
| TestFlightで配布、App Storeで無料公開 | Apple Developer Program加入時と毎年の更新時。アプリごとの登録料ではなく、開発者の会費 | 年12,800円 |
| 上記にWorkers有料プランを12か月追加 | 有料化した月から最低月5ドル。既存の同一契約と重複計上しない | 年21,800円から |
| 上記に毎日5分の外部リアルタイム文字起こしを1人分追加 | 30日×12か月、下記の単価で音声のみ | 年約26,390円から |

Appleの[日本向けアプリ内課金表示](https://apps.apple.com/jp/app/apple-developer/id640199958)は12,800円。[登録ページ](https://developer.apple.com/jp/programs/enroll)の基準は年99米ドルで、地域で異なる。14,500円前後を見込んでいた場合も、登録直前に円建ての金額と自動更新日を確認する。[無料アカウントの範囲](https://developer.apple.com/jp/help/account/basics/about-your-developer-account)と[配布・TestFlightの内容](https://developer.apple.com/jp/programs/whats-included/)を確認し、配布や権限の検証が必要になる直前に加入を判断する。

## 何を増やすと費用が変わるか

- **日記の音声入力**　端末内で文字起こしと整文が完結すれば外部APIの従量費は0円。外部サービスを選ぶ場合、例として[OpenAIの料金表](https://developers.openai.com/api/docs/pricing)の gpt-live-transcribe は推定0.017ドル/分。5分×月30日なら1人月2.55ドル（約383円）、100人で月255ドル（約38,250円）。整文に別のモデルを使えば入力・出力のトークン料金、音声を保存すれば保管と転送も加わる。[ChatGPTの月額とAPI料金は別会計](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform)。外部送信は明示的に同意した利用者だけにする。
- **Buddyと連携用のサーバー**　今の端末内応答を残す。[Workers無料枠](https://developers.cloudflare.com/workers/platform/pricing/)は1日10万リクエスト、1回のCPU時間10ms。[Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/)は1日合計1万Neuronsまで無料。無料枠を超えて継続するには有料化が必要で、月額に加えAI超過分が1,000 Neuronsあたり0.011ドル。会話の長さとモデルで消費量は変わる。既存の[日30回・最短5秒の制限](task-calendar-buddy.md)に全体の予算上限も組み合わせる。
- **同期・友達調整・コミュニティ**　[Cloud Firestore](https://firebase.google.com/docs/firestore/pricing)の無料枠は対象DBで読取5万件/日、書込・削除各2万件/日、データ1GiBなど。例えば100人が1日10回、毎回50件を新規取得すると、一覧だけで5万読取。投票の再表示やリアルタイム更新も加わる。無料プランでは上限到達で処理が止まる場合があり、従量課金プランでは超過分に料金が発生する。期間・件数を絞って取得する。
- **写真・録音**　プロフィール写真は端末内保存を基本にする。[Cloud Storage for Firebase](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)を使う場合はBlazeへの切り替え条件を確認。請求先登録と実際の課金は別で、容量・操作・ダウンロードなどに応じて変わる。録音は保存する必要があるか先に決める。
- **Notion・予約メール**　認証を仲介するサーバーや定期同期の実行、メールの送信件数が増えると利用サービスの無料枠を超える場合がある。まず手動送信で計測し、定期実行の前に契約ごとの上限と失敗時の再送回数を確認する。
- **公開後の運営**　独自ドメインを取得する時は登録・更新料、課金を始める時はストアの販売条件・手数料、投稿を開放する時は通報対応・問い合わせ・保守の時間を別に見積もる。無料公開の試算には含めていない。

有料化の前に、管理画面で予算通知を設定する。通知だけでは課金は止まらないため、日ごとの全体上限と1人ごとの回数・分数制限をアプリ側にも設ける。上限時は録音の外部送信を止め、手入力や端末内の機能を残す。

## 再開するときの検討順

1. **Web版を持ち込めるか小さく試す。** 今あるHTML・CSS・JavaScriptを活かす候補は[Capacitor](https://capacitorjs.com/docs)。まず今日・ノート・タイマーをiPhoneで動かし、必要な部分をSwiftで補う。Safariやホーム画面版とアプリの保存領域は分かれる前提で、同期済みデータと、端末内の写真・未同期ノートを分けて移行テストする。旧データを残して件数と中身を照合する。通知、画面ロック後の計時、ログイン、オフライン、外部リンクも確認。[審査基準4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)を踏まえ、iPhoneで使う価値を実機で確かめる。
2. **音声日記を先に試す。** マイク → [音声認識](https://developer.apple.com/videos/play/wwdc2025/277/) → [端末内の言語モデル](https://developer.apple.com/documentation/foundationmodels)で整文 → 原文と見比べる → 保存。方言・感情・固有名詞は残し、推測や励ましを勝手に足さない。対応機種、日本語、必要なモデルの準備状況を確認し、使えない場合もキーボードの音声入力と手直しで残せるようにする。ChatGPTから書き戻す案は、本人認証と保存前確認を設計してから改めて検討。
3. **Notionを簡単につなぐ。** [OAuth認証](https://developers.notion.com/guides/authorization/overview)で「Notionとつなぐ」→ 許可 → 保存先を選ぶ。秘密鍵はサーバーで管理し、解除できるようにする。最初は確認済みの日記を片方向に送る。二重作成を防ぎ、双方向同期は競合と削除の扱いを決めてから。
4. **25分・30分の集中を守る。** [Screen Timeの個人向け認証](https://developer.apple.com/videos/play/wwdc2022/110336/)で本人が選んだアプリを集中中だけ制限する案。Family Controls・Managed Settings・Device Activityを使い、終了・中断・再起動時に制限が残らないか検証する。本人は許可を取り消せる。配布には[本体と拡張の権限申請](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)が必要。審査結果を前提に日程を約束しない。
5. **小さな仲間との共有を試す。** まず招待した相手に、本人が選んだルーティンの内容だけを渡し、受け手が確認して自分用に編集できる形を検討。次に運動などの小さなグループで「今日歩けた」とひとこと送れ、そっと応援を返せる形を試す。日記、予定、場所、実績は初期状態で非公開。ランキングや反応数は表に出さず、交流自体を非表示にできるようにする。投稿を開く前に[審査基準1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content)のフィルタリング、通報対応、ブロック、連絡先を整える。

次に決めるのは、最初の試用者と対象のiPhone、移行したい端末内データ、毎月使ってよい上限。公開前に最新の料金・審査要件・プライバシー表示をもう一度確認する。

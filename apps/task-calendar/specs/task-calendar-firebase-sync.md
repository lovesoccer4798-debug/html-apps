# 仕様: Task Calendar — ログインと共有（Firebase・v6第2段階）

- **作成日**: 2026-07-15
- **最終更新**: 2026-07-15
- **ステータス**: Phase A・Phase B 実装済み（2026-07-16）。衝突解決はいずれもドキュメント単位の後勝ち＋差分がないときは書き込まない（無料枠節約）
- **関連**: v6仕様 §4 / ADR予定（SDK同梱）

## 1. 目的

Googleログインで複数端末からデータを使え、**カレンダー単位で他の人と共有**できるようにする（例: 彼女と「俺たち」カレンダーを相互編集）。TimeTreeの共有体験を無料で。

## 2. 前提（無料の担保）

- **Firebase Sparkプラン**: カード登録不要 → 自動課金は構造的に発生しない（無料枠超過時は一時停止のみ）
- 無料枠の目安: Firestore 読取5万/日・書込2万/日・保存1GiB、Auth無制限 → 2人利用なら余裕
- SDKはCDNではなく**リポジトリに同梱**（ADRを書く。オフラインPWAを維持）

## 3. スコープ（段階分け）

### Phase A — ログイン＋自分のデータ同期（バックアップ）

- 設定に「ログイン（Google）」。ログインすると localStorage の全データを Firestore `users/{uid}` に保存・同期
- 端末2台目でログイン → データ復元。オフライン時はローカル動作→復帰時同期（項目ごとの updatedAt で後勝ち）
- ログアウトしてもローカルデータは残る（ローカルファースト）

### Phase B — カレンダー共有（実装メモ: 2026-07-16）

- 設定の「共有カレンダー」で作成 → 招待コード（8桁英数・I/O/0/1除外）発行。相手の参加IDを登録後、コード入力で参加（既定=閲覧専用）
- 実装は `shared/{招待コード}` の1ドキュメント = 1カレンダー（`{title, color, ownerUid, members:{uid:{role,email}}, updatedAt, tasks[], events[]}`）。v133ではオーナーが登録したメンバーのみ参加可能
- ローカルでは共有項目も db.tasks / db.events に `calendarId='s:コード'` で持つ → チェック・スワイプ・チップ・色・予定表モードが既存コードのまま動く。参加コード一覧（sharedJoined）は自分の users ドキュメントにも同期、タイトル・権限の控え（sharedCache）は端末のみ
- 受信は onSnapshot のリアルタイム購読、送信は3秒デバウンス＋差分がないときは書かない。自分の users ドキュメントには共有項目を含めない（共有ドキュメントが正）
- **メンバーごとの権限をオーナーが設定**（オーナー回答）: 「編集可／閲覧専用（既定）／解除（非表示）」の3段階。オーナーはいつでも変更可
- **メンバーごとの権限をオーナーが設定**（オーナー回答）: 「編集可／閲覧専用（既定）／非表示（見せない）」の3段階。オーナーはいつでも変更可
  - 編集可: 読み書き両方
  - 閲覧専用: 読みのみ（追加・編集・削除ボタンを出さない＋ルールでも書き込み拒否）
  - 解除はメンバー登録を削除。コードだけで再参加できない。以前取得した控えは回収できない。
- チップに参加カレンダーが並ぶ（自分のと同じ操作感）。退出・オーナーによるメンバー解除あり
- Firestoreセキュリティルール: 本人のuid配下のみ／共有は members[uid].role で判定（editor=読み書き・viewer=読みのみ）。UIだけでなくルールでも権限を強制。v133への更新は shared と配下の photos だけを差し替える。他の公開済みルールは保持する。

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /taskareVaults/{uid} {
      function ownVault() {
        return request.auth != null && request.auth.uid == uid;
      }
      function validEntry() {
        let e = request.resource.data;
        return e.keys().hasOnly(['rev','at','body'])
          && e.rev is int && e.rev > 0 && e.at is int
          && e.body is string && e.body.size() > 0 && e.body.size() <= 900000;
      }
      allow get: if ownVault();
      allow create: if ownVault() && validEntry() && request.resource.data.rev == 1;
      function splitEntry() {
        let e = request.resource.data;
        return e.format == 2 && e.rev is int && e.rev > 0 && e.at is int
          && e.count in [1,2] && e.hash.matches('[0-9a-f]{64}');
      }
      function validPart(parent, i) {
        let p = getAfter(parent).data;
        let e = request.resource.data;
        return i in ['0','1'] && p.format == 2 && p.rev == e.rev
          && (!exists(parent) || get(parent).data.rev < p.rev)
          && e.keys().hasOnly(['rev','body']) && e.body is string
          && e.body.size() > 0 && e.body.size() <= 850000;
      }
      allow update: if ownVault() && request.resource.data.rev == resource.data.rev + 1
        && ((resource.data.get('format',1) == 1 && validEntry())
          || (request.resource.data.keys().hasOnly(['format','rev','at','count','hash']) && splitEntry()));
      match /parts/{i} {
        allow get: if ownVault();
        allow create, update: if ownVault() && validPart(/databases/$(database)/documents/taskareVaults/$(uid),i);
      }
      match /cycles/{slot} {
        function validCycle() {
          let root = /databases/$(database)/documents/taskareVaults/$(uid);
          let e = request.resource.data;
          return slot.matches('d[0-6]|w[0-3]|m([0-9]|1[01])')
            && e.keys().hasOnly(['format','rev','at','count','hash','day','bucket'])
            && splitEntry() && e.bucket is int && e.day.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}')
            && e.rev == get(root).data.rev && getAfter(root).data.rev == e.rev + 1
            && getAfter(root).data.format == 2;
        }
        allow get, list: if ownVault();
        allow create: if ownVault() && validCycle();
        allow update: if ownVault() && validCycle() && request.resource.data.bucket > resource.data.bucket;
        match /parts/{i} {
          allow get: if ownVault();
          allow create, update: if ownVault() && validPart(/databases/$(database)/documents/taskareVaults/$(uid)/cycles/$(slot),i);
        }
      }
      match /history/{day} {
        allow get: if ownVault();
        allow create: if ownVault() && validEntry() && day.matches('[0-9]{4}-[0-9]{2}-[0-9]{2}');
      }
    }
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    match /shared/{calId} {
      function signed() { return request.auth != null; }
      function owner(d) { return signed() && d.ownerUid == request.auth.uid; }
      function role(d) { return d.members.get(request.auth.uid, {}).get('role',''); }
      function reader(d) { return owner(d) || (signed() && role(d) in ['viewer','editor']); }
      function writer(d) { return owner(d) || (signed() && role(d) == 'editor'); }
      function leave() {
        let uid = request.auth.uid;
        return uid in resource.data.members && !(uid in request.resource.data.members)
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['members'])
          && request.resource.data.members.diff(resource.data.members).affectedKeys().hasOnly([uid]);
      }
      allow get: if reader(resource.data);
      allow create: if owner(request.resource.data) && request.resource.data.members == {};
      allow update: if signed() && request.resource.data.ownerUid == resource.data.ownerUid
        && (owner(resource.data) || leave() || (writer(resource.data)
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['tasks','events','updatedAt'])
          && request.resource.data.tasks is list && request.resource.data.events is list
          && request.resource.data.updatedAt is int));
      allow delete: if owner(resource.data);

      match /photos/{photoId} {
        function parentDoc() {
          return get(/databases/$(database)/documents/shared/$(calId)).data;
        }
        allow read: if reader(parentDoc());
        allow create: if writer(parentDoc()) && request.resource.data.by == request.auth.uid
          && request.resource.data.bin is bytes;
        allow delete: if owner(parentDoc()) || (writer(parentDoc()) && resource.data.by == request.auth.uid);
      }
    }
    // スケジュール調整のリンク予約: 相手はログインなしで開くので read/pick を無認証に許可
    match /meet/{code} {
      allow get: if true; // リンク（コード）を知っている相手が候補を読む
      allow create: if request.auth != null && request.resource.data.ownerUid == request.auth.uid;
      allow update: if
        // オーナー本人はいつでも更新できる（確定・Meetリンク・空き枠の同期）
        (request.auth != null && resource.data.ownerUid == request.auth.uid)
        // 相手（未ログイン）は「open→picked」の一度きり。ownerUid/slots は変えられない
        || (resource.data.status == 'open'
            && request.resource.data.status == 'picked'
            && request.resource.data.ownerUid == resource.data.ownerUid
            && request.resource.data.slots == resource.data.slots);
      allow delete: if request.auth != null && resource.data.ownerUid == request.auth.uid;
    }
    // プロフィール帳を「本人に書いてもらう」リンク。
    // 持ち主はログインして作成。相手はログインなしで読む/回答する（コードを知っている人だけ）。
    match /profileRequests/{code} {
      allow get: if true;
      allow create: if request.auth != null && request.resource.data.ownerUid == request.auth.uid;
      allow update: if resource.data.status == 'open'
        && request.resource.data.ownerUid == resource.data.ownerUid
        && request.resource.data.personName == resource.data.personName
        && request.resource.data.status == resource.data.status
        && request.resource.data.questions == resource.data.questions
        && request.resource.data.responses.size() == resource.data.responses.size() + 1;
      allow delete: if request.auth != null && resource.data.ownerUid == request.auth.uid;
    }
  }
}
```

### やらないこと（当面）

- リアルタイムの既読・通知、ルーティン/睡眠/メモの共有（共有はカレンダー項目のみ）、アカウント削除以外の管理機能

## 4. エッジケース

- 同じ項目を2人が同時編集 → updatedAt 後勝ち（消えた側の内容は上書き前にローカル履歴へ）
- オフラインで招待コード入力 → オンライン時に再試行を促す
- 無料枠停止時 → 同期エラーを表示しローカル動作を継続（データは失わない）

## 5. 完成の定義（Phase A）

- [ ] Googleログイン→2台目で同じデータが見える。オフライン→復帰で同期
- [ ] ログアウト後もローカルで全機能が動く
- [ ] 全回帰PASS。Firebase設定値はリポジトリに公開してよいもののみ（apiKey等は公開前提の値）

## 6. 論点の決定（2026-07-15 オーナー回答）

1. ログインは**Googleのみ**（Apple/匿名は後回し）
2. **Phase A→Bの2段階**で進める
3. 共有権限は**オーナーがメンバーごとに「編集可／閲覧専用（既定）／非表示」を選べる**（§3 Phase Bに反映）

## v127　同期容量と分割保存

設定には端末の同期対象JSONのUTF-8量を表示する。通常90万バイト、分割時165万バイトに対し70・85・95%で注意を強める。プロジェクト全体の課金量とは別。
本人が比較画面で承認した後に分割方式へ切り替える。先に全端末を更新し、上記ルールを適用する。既存の端末控えと history は保持。分割後は書き込みのあった日・月曜始まりの週・月の最初の更新前を各7・4・12枠に保管する。空白期間の補完はしない。

## v129　編集中の同期と確認
入力中に届いた変更は編集後に自動再比較。同じ未解決の確認通知は繰り返さない。プロフは項目ごとに結合する。異なる内容を両方で編集した場合のみ各項目の候補を選び、確定は一つにまとめる。初回・大幅減少・原点ノートの削除・復元後は引き続き保護する。

### v140 本人用の暗号化試験
試験専用の復旧コードを別環境で読み込み、本人・世代を確認して復号する。現行の分割上限を適用し、破損、欠落、鍵違い、過去世代の自動適用を拒否。旧形式の原本と履歴には書き込まない。

### v141 引き継ぎの隔離試験
新端末で復旧コードを入力し、元端末から別経路で受け取った世代とハッシュを照合する。検証済み世代だけを基点に別領域へ追加し、旧版・競合・応答消失時も既存控えを変更しない。実際の同期や鍵保存は無効のまま。

### 暗号化の第3段階（エミュレータ限定）
試験用の別領域で本人だけが暗号化済みの世代を追加・個別取得できることを確認。移行時の旧世代が一致し、親・世代・全分割片が同時に保存できた場合のみ旧領域を読取専用にする。他の利用者は影響を受けない。旧世代・旧控えの変更や削除、欠落、競合、巻き戻しを拒否する。実環境用のルールやアプリの読み込み内容は変更しない。

### 暗号化の第4段階（隔離試験）
端末外に控えた復旧コードの再入力と本人・世代照合、復号・形式検証に成功した場合だけ、書き出し不可のデータ鍵を試験用IndexedDBに追加。既存鍵を上書きしない。別端末はコードと信頼済みの照合情報で復旧する。本番は無変更。

### 暗号化の第5段階（隔離試験）
暗号文のサイズ、保管世代と概算利用量を送信前に確認する。容量不足や通信断、競合では元の控えと未送信の暗号文を維持し、応答消失時は世代とハッシュを照合する。無料枠は共有のため実測できない場合は停止する。実環境への適用は含めない。

### 暗号化の第6段階（隔離検証）
ダミー記録だけで端末間の暗号化・通信断・復号とアプリの復元・復元前控えへの切り戻しを通しで確認する。実機とシミュレーションを区別する。本番への接続、移行、ルール変更は行わない。

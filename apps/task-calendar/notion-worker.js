/* Task Calendar — 連携中継（Cloudflare Worker）: Notion ＋ Googleカレンダー常時連携
 *
 * なぜ必要か:
 * - Notion API（api.notion.com）はブラウザから直接呼べない（CORS非対応）→ この Worker が中継
 * - Googleカレンダーの「常時連携」には client_secret が必要で、ブラウザに置けない → この Worker が保持
 *
 * ─ デプロイ手順（無料・カード不要）─
 * 1. https://dash.cloudflare.com/ → Workers & Pages → 既存のWorkerを開く（新規でも可）
 * 2. Edit code でこのファイルの中身をまるごと貼り替えて Deploy
 * 3. Worker の Settings → Variables and Secrets（既存の3つに加えて、Google用に2つ追加）:
 *      NOTION_TOKEN        … Notion のトークン（ntn_xxx）〔既存〕
 *      TC_SHARED_SECRET    … アプリと合わせる合言葉〔既存〕
 *      ALLOW_ORIGIN        … https://taskare.pages.dev 〔既存・アプリを開くURL〕
 *      GOOGLE_CLIENT_ID     … Google Cloud Console の OAuthクライアントID〔新規・Secret〕
 *      GOOGLE_CLIENT_SECRET … 同クライアントの「クライアント シークレット」〔新規・Secret〕
 *        （https://console.cloud.google.com/apis/credentials → 該当のOAuthクライアントを開くと表示）
 * 4. アプリ側の設定は不要（Notion連携のWorker URL・合言葉をそのまま使います）。
 *    アプリの 設定 → Googleカレンダー → 「再連携」を1回すると、以後は自動更新（常時連携）になります。
 *
 * ─ Notion側の準備（初回のみ・設定済みならそのまま）─
 * - https://www.notion.so/my-integrations でトークン取得、DBに接続、プロパティ:
 *      名前（Title）／日付（Date）／日記（Text）／メモ（Text）／できたこと（Number）
 *      ／就寝（Text）／起床（Text）
 *   ＋ アプリの設定でONにしたときだけ使う任意のプロパティ:
 *      タスク（Text）        … その日に完了したタスク名の箇条書き
 *      天気（Select）        … 晴れ／くもり／雨／雪 のいずれか
 *   ※ アプリ側でOFFのあいだは送られないので、プロパティが無くても動く。
 *     ONにしたのにプロパティが無いと、Notionが検証エラーを返してその日の記録ごと失敗する。
 */

const NOTION_VERSION = '2022-06-28';

export default {
  async fetch(request, env) {
    const origin = env.ALLOW_ORIGIN || '*';
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-TC-Secret',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return json({ error: 'method' }, 405, cors);

    // 合言葉チェック（Worker URLが漏れても勝手に書き込まれないように）
    // 貼り付け時に紛れ込みがちな前後の空白・改行は除去して比較・利用する
    const secret = (env.TC_SHARED_SECRET || '').trim();
    const token = (env.NOTION_TOKEN || '').trim();
    if ((request.headers.get('X-TC-Secret') || '').trim() !== secret) {
      return json({ error: 'unauthorized' }, 401, cors);
    }

    // ─ Googleカレンダー常時連携（トークン交換・自動更新）─
    const path = new URL(request.url).pathname;
    if (path.endsWith('/gcal/exchange') || path.endsWith('/gcal/refresh')) {
      const cid = (env.GOOGLE_CLIENT_ID || '').trim();
      const csec = (env.GOOGLE_CLIENT_SECRET || '').trim();
      if (!cid || !csec) return json({ error: 'gcal-not-configured' }, 501, cors);
      let body2;
      try { body2 = await request.json(); } catch (e) { return json({ error: 'bad-json' }, 400, cors); }
      const form = path.endsWith('/gcal/exchange')
        ? { code: body2.code, client_id: cid, client_secret: csec, redirect_uri: body2.redirectUri, grant_type: 'authorization_code' }
        : { refresh_token: body2.refreshToken, client_id: cid, client_secret: csec, grant_type: 'refresh_token' };
      try {
        const g = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(form),
        });
        const data = await g.json();
        if (!g.ok) return json({ error: 'google-token', status: g.status, detail: data.error || '' }, 502, cors);
        // access_token / refresh_token / expires_in をそのままアプリへ（Workerには保存しない）
        return json({ access_token: data.access_token, refresh_token: data.refresh_token || null, expires_in: data.expires_in || 3600 }, 200, cors);
      } catch (e) {
        return json({ error: 'worker', detail: String(e) }, 500, cors);
      }
    }

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad-json' }, 400, cors); }
    const { dbId, date, title, diary, memo, doneCount, bed, wake, tasks, weather } = body || {};
    if (!dbId || !date) return json({ error: 'missing dbId/date' }, 400, cors);

    const headers = {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    };

    const props = {
      '名前': { title: [{ text: { content: title || date } }] },
      '日付': { date: { start: date } },
    };
    const long = typeof diary === 'string' && diary.length > 2000;
    let archive = long && body.archiveDiary === true;
    if (diary != null) props['日記'] = { rich_text: richText(diary) };
    if (memo != null) props['メモ'] = { rich_text: richText(memo) };
    if (typeof doneCount === 'number') props['できたこと'] = { number: doneCount };
    // その日にやったタスク名（アプリ側の設定がONのときだけ送られてくる。
    // Notion側に「タスク」というテキストプロパティが無いと書き込みでエラーになるので、
    // 送られてきたときだけ設定する）
    if (tasks != null) props['タスク'] = { rich_text: richText(tasks) };
    // 天気（アプリ側の設定がONのときだけ）。Notion側は「晴れ／くもり／雨／雪」のセレクト。
    // 空文字のときは選択を外す（前日の天気が残らないように）
    if (weather != null) props['天気'] = { select: weather ? { name: String(weather) } : null };
    if (bed != null) props['就寝'] = { rich_text: [{ text: { content: String(bed) } }] };
    if (wake != null) props['起床'] = { rich_text: [{ text: { content: String(wake) } }] };

    const size = () => new TextEncoder().encode(JSON.stringify(props)).length;
    if (props['日記'] && (props['日記'].rich_text.length > 100 || size() > 450000)) {
      archive = true;
      delete props['日記'];
    }
    if (size()>450000 || Object.values(props).some(p=>p.rich_text?.length>100)) {
      return json({error:'property-too-large'},413,cors);
    }
    try {
      // 同じ日付のページを検索 → あれば更新、なければ作成（upsert）
      const q = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
        method: 'POST', headers,
        body: JSON.stringify({ filter: { property: '日付', date: { equals: date } }, page_size: 1 }),
      });
      if (!q.ok) return json({ error: 'notion-query', status: q.status, detail: await q.text() }, 502, cors);
      const found = (await q.json()).results?.[0];

      let res;
      if (found) {
        res = await fetch(`https://api.notion.com/v1/pages/${found.id}`, {
          method: 'PATCH', headers, body: JSON.stringify({ properties: props }),
        });
      } else {
        res = await fetch('https://api.notion.com/v1/pages', {
          method: 'POST', headers, body: JSON.stringify({ parent: { database_id: dbId }, properties: props }),
        });
      }
      if (!res.ok) return json({ error: 'notion-write', status: res.status, detail: await res.text() }, 502, cors);
      if (archive) {
        const page = await res.json();
        await appendDiary(page.id, diary, headers);
      }
      return json({ ok: true, fullDiary: true, archived: archive, updated: Boolean(found) }, 200, cors);
    } catch (e) {
      return json({ error: 'worker', detail: String(e) }, 500, cors);
    }
  },
};

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors } });
}

// Split on code point boundaries. Reject oversized properties instead of truncating.
function richText(str) {
  const chunks=[];
  let content='';
  for(const c of String(str)) {
    if(content.length+c.length>1900) {
      chunks.push({text:{content}});
      content='';
    }
    content+=c;
  }
  chunks.push({text:{content}});
  return chunks;
}

// Keep user blocks intact. A partial upload can resume at the first absent paragraph.
async function appendDiary(id, text, headers) {
  if(!id || typeof text!=='string') throw Error('invalid-diary');
  const base='https://api.notion.com/v1/blocks/'+encodeURIComponent(id)+'/children';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  const tag=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('').slice(0,16);
  const existing=new Set();
  let cursor='';
  do {
    const response=await fetch(base+'?page_size=100'+(cursor?'&start_cursor='+encodeURIComponent(cursor):''),{headers});
    if(!response.ok) throw Error('diary-read-'+response.status);
    const data=await response.json();
    for(const block of data.results) {
      if(block.type==='paragraph') existing.add(block.paragraph.rich_text.map(t=>t.plain_text).join(''));
    }
    cursor=data.next_cursor;
  } while(cursor);
  const chunks=richText(text);
  const total=Math.ceil(chunks.length/10);
  let children=[];
  async function flush() {
    if(!children.length) return;
    const response=await fetch(base,{method:'PATCH',headers,body:JSON.stringify({children})});
    if(!response.ok) throw Error('diary-append-'+response.status);
    children=[];
  }
  for(let i=0;i<total;i++) {
    const label='あのね。ノート  '+(i+1)+' / '+total+'  ·  '+tag+'\n';
    const parts=chunks.slice(i*10,i*10+10);
    if(existing.has(label+parts.map(t=>t.text.content).join(''))) continue;
    const block={object:'block',type:'paragraph',paragraph:{rich_text:[
      {type:'text',text:{content:label},annotations:{bold:true,color:'gray'}},...parts
    ]}};
    if(new TextEncoder().encode(JSON.stringify([...children,block])).length>440000) await flush();
    children.push(block);
  }
  await flush();
}

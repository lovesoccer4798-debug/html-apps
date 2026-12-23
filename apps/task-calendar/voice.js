'use strict';
window.TaskareVoice = (() => {
  const key = 'taskare.voice.v1';
  const voices = {
    standard: ['標準語','この期間に重ねたこと','小さな約束も、ひとつずつ守れました。','の予定がありました。','今日もおつかれさま。ひと息ついたら、今日できたことを一つだけ思い出してみよう。','おやすみなさい。ゆっくり休んでね。'],
    kansai: ['関西弁','この間、積み重ねてきたこと','小さな約束も、ひとつずつ守れたね。よう頑張ったなぁ。','の予定があったね。','今日もおつかれさん。ちょっとひと息つこか。','おやすみ。ゆっくり休んでな。'],
    osaka: ['大阪弁','ここまでやってきたこと','自分との約束、ちゃんと守れてるやん。ええ感じやで。','の予定があったで。','今日もよう頑張ったな。ちょっと休んどきや。','おやすみ。あったかくして寝ぇや。'],
    hakata: ['博多弁','この間に積み重ねてきたこと','自分との約束、ちゃんと守れとるね。よう頑張ったね。','の予定があったとよ。','今日もおつかれさま。ちょっとひと息つこっか。','おやすみ。ゆっくり休んでね。'],
    tsugaru: ['津軽弁','こごまで積み重ねてきたこと','自分との約束、ひとっつずつ守ったんだの。よぐけっぱったね。','の予定があったんだの。','今日もおつかれさん。よぐけっぱったの。','おやすみ。ゆっくり休んでけろ。'],
    hiroshima: ['広島弁','ここまで積み重ねてきたこと','自分との約束、ちゃんと守れとるね。よう頑張ったね。','の予定があったんよ。','今日もおつかれさま。ちょっと休んでいきんさい。','おやすみ。ゆっくり休みんさいね。'],
  };
  let current = 'standard';
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(voices,saved)) current = saved;
  } catch { /* Use the default voice. */ }
  const select = document.getElementById('recap-voice');
  const preview = document.getElementById('voice-preview');
  for (const [id,[label]] of Object.entries(voices)) select.add(new Option(label,id));
  select.value = current;
  preview.textContent = voices[current][2];
  select.onchange = () => {
    try {
      localStorage.setItem(key,select.value);
      current = select.value;
      preview.textContent = voices[current][2];
    } catch {
      select.value = current;
      preview.textContent = '保存できませんでした。前の話し方を使います。';
    }
  };
  return { get line() { return voices[current]; } };
})();

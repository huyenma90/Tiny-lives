// The named residents of the player's tower. Odds are never shown: `yes`, `no`
// and `meh` are what they say about a job, and `gossip` is what Aunt Hạnh knows
// about them. A person with `bluff` always gives the `yes` line. `unharmed` people
// have no injured or turned portrait: the youngest two, and Duy, who is only a voice.
const c = (key, name, en, f, u, stats, text) => ({ key, name: [name, en], f, u, stats, ...text });

export const CAST = [
  c('hanh', 'Cô Hạnh', 'Aunt Hạnh', 8, 2, { str: .3, spd: .4, nerve: .55, tech: .1, med: .3, talk: .9, aim: .05 }, {
    role: ['Hàng xóm sát vách', 'Next-door neighbour'],
    yes: ['Nói chuyện thì cô rành. Cả tòa này ai cô chẳng quen mặt.', 'Talking I can do. There is not a face in this building I don\'t know.'],
    no: ['Cô già rồi con ơi, việc này cô làm không nổi đâu.', 'I\'m too old for that one, dear. I really can\'t.'],
    meh: ['Để cô thử, mà con đừng trông mong quá.', 'I\'ll try. Just don\'t hope too hard.'],
    gossip: ['', ''] }),
  c('luc', 'Bác Lực', 'Uncle Lực', 6, 0, { str: .35, spd: .15, nerve: .95, tech: .4, med: .3, talk: .6, aim: .9 }, {
    role: ['Cựu chiến binh', 'War veteran'],
    yes: ['Tay này cầm súng từ hồi mười tám. Chưa run bao giờ.', 'These hands held a rifle at eighteen. They have never shaken.'],
    no: ['Cái chân bác hỏng từ hồi chiến trường. Bác sợ chạy không kịp.', 'My leg never came back from the war. I\'m afraid I won\'t be quick enough.'],
    meh: ['Bác làm được, nhưng chậm.', 'I can do it. Slowly.'],
    gossip: ['Ông Lực gan lắm, có điều leo hai tầng là phải ngồi thở.', 'Old Lực has guts, but two flights of stairs and he has to sit down.'] }),
  c('khang', 'Khang', 'Khang', 5, 1, { str: .95, spd: .65, nerve: .15, tech: .15, med: .05, talk: .3, aim: .2 }, {
    role: ['Huấn luyện viên gym', 'Gym trainer'], bluff: true,
    yes: ['Chuyện nhỏ. Đưa tôi việc nào khó hơn đi.', 'Easy. Got anything harder?'],
    no: ['', ''], meh: ['', ''],
    gossip: ['Thằng Khang to xác vậy chứ thấy máu là xỉu. Hôm nọ đứt tay mà nó khóc.', 'Khang is all muscle, but he faints at blood. He cried over a cut finger last week.'] }),
  c('ngoc', 'Chị Ngọc', 'Ngọc', 7, 0, { str: .4, spd: .55, nerve: .85, tech: .3, med: .98, talk: .6, aim: .2 }, {
    role: ['Y tá cấp cứu', 'ER nurse'],
    yes: ['Tôi trực cấp cứu chín năm rồi. Để tôi.', 'Nine years in the ER. Leave it to me.'],
    no: ['Tôi mới tan ca mười hai tiếng, tay chân rã rời. Nên chọn người khác.', 'I just came off a twelve-hour shift. Pick someone fresher.'],
    meh: ['Tôi sẽ cẩn thận.', 'I\'ll be careful.'],
    gossip: ['Con Ngọc y tá được lắm. Mất nó là mất người chữa bệnh đó nghe.', 'Ngọc is a good nurse. Lose her and nobody here can treat a wound.'] }),
  c('vinh', 'Ông Vĩnh', 'Mr. Vĩnh', 7, 3, { str: .4, spd: .25, nerve: .2, tech: .2, med: .05, talk: .65, aim: .3 }, {
    role: ['Chủ nhiều căn hộ', 'Owns half the flats'], bluff: true,
    yes: ['Tôi đã nói là tôi làm được. Cậu nghi ngờ tôi à?', 'I said I can do it. Are you doubting me?'],
    no: ['', ''], meh: ['', ''],
    gossip: ['Ông Vĩnh chỉ biết sai người khác thôi. Giao việc là ổng trốn.', 'Mr. Vĩnh only knows how to order people around. Give him a job and he hides.'] }),
  c('na', 'Bé Na', 'Little Na', 2, 1, { str: .05, spd: .7, nerve: .5, tech: .1, med: .05, talk: .4, aim: 0 }, {
    role: ['Chín tuổi, lạc ba mẹ', 'Nine, lost her parents'], child: true, unharmed: true,
    yes: ['', ''], no: ['', ''], meh: ['', ''], gossip: ['', ''] }),
  c('sau', 'Bà Sáu', 'Grandma Sáu', 4, 0, { str: .05, spd: .05, nerve: .8, tech: .05, med: .55, talk: .5, aim: 0 }, {
    role: ['Tám mươi tuổi, ở một mình', 'Eighty, lives alone'],
    yes: ['Hồi đó bà bốc thuốc cho cả xóm. Để bà coi.', 'I used to mix medicine for the whole village. Let me look.'],
    no: ['Bà đi còn phải vịn tường, con giao bà việc này là hại bà rồi.', 'I hold the wall to walk, child. This would be the end of me.'],
    meh: ['Bà ráng.', 'I will try.'],
    gossip: ['Bà Sáu biết thuốc nam, mà đi chậm lắm.', 'Grandma Sáu knows her herbs, but she is so very slow.'] }),
  c('bich', 'Cô Bích', 'Bích', 3, 2, { str: .72, spd: .12, nerve: .6, tech: .2, med: .25, talk: .55, aim: .1 }, {
    role: ['Chủ quán cơm', 'Runs the rice shop'],
    yes: ['Cô khiêng nồi năm chục ký mỗi sáng. Việc nặng cứ để cô.', 'I lift a fifty-kilo pot every morning. Heavy things are mine.'],
    no: ['Người cô vầy mà bắt chạy cầu thang hả con? Cô đứt hơi giữa đường mất.', 'Me, running stairs? I\'d be out of breath halfway.'],
    meh: ['Được, mà để từ từ cô làm.', 'Fine, but let me take my time.'],
    gossip: ['Con Bích khỏe như trâu, có điều làm gì cũng từ từ.', 'Bích is strong as an ox. Just never in a hurry.'] }),
  c('tuan', 'Anh Tuấn', 'Tuấn', 4, 2, { str: .6, spd: .5, nerve: .6, tech: .95, med: .1, talk: .35, aim: .4 }, {
    role: ['Thợ điện', 'Electrician'],
    yes: ['Điện nước tòa này một tay tôi sửa. Nhắm mắt cũng làm được.', 'I wired half this building. I could do it blindfolded.'],
    no: ['Nói thật là tôi không giỏi vụ này.', 'Honestly, not my thing.'],
    meh: ['Tôi làm được, chắc vậy.', 'I can manage. Probably.'],
    gossip: ['Thằng Tuấn ít nói mà làm đâu ra đó.', 'Tuấn hardly talks, but what he fixes stays fixed.'] }),
  c('linh', 'Linh', 'Linh', 3, 0, { str: .45, spd: .96, nerve: .7, tech: .4, med: .2, talk: .5, aim: .35 }, {
    role: ['Sinh viên, chạy điền kinh', 'Student, track runner'],
    yes: ['Em chạy bốn trăm mét cho trường. Tụi nó không đuổi kịp em đâu.', 'I run the 400 for my school. They won\'t catch me.'],
    no: ['Việc này cần sức, em sợ em kéo không nổi.', 'That needs muscle. I don\'t think I can pull it.'],
    meh: ['Em đi được. Chỉ em phải làm gì đi.', 'I\'ll go. Just tell me what to do.'],
    gossip: ['Con Linh lanh lẹ, sáng nào cũng thấy nó chạy bộ mười vòng.', 'Linh is quick. Ten laps every morning, that girl.'] }),
  c('phong', 'Phong', 'Phong', 2, 3, { str: .5, spd: .5, nerve: .3, tech: .45, med: .1, talk: .6, aim: .45 }, {
    role: ['Nợ tiền cả tòa nhà', 'Owes everyone money'], bluff: true,
    yes: ['Tin tôi đi. Lần này tôi không làm mấy người thất vọng đâu.', 'Trust me. I won\'t let you people down this time.'],
    no: ['', ''], meh: ['', ''],
    gossip: ['Phong mượn tiền cô ba tháng chưa trả. Nó nói gì con cũng trừ hao một nửa.', 'Phong has owed me money for three months. Believe half of what he says.'] }),
  c('quang', 'Thầy Quang', 'Teacher Quang', 6, 1, { str: .35, spd: .4, nerve: .6, tech: .4, med: .3, talk: .95, aim: .1 }, {
    role: ['Giáo viên cấp ba', 'High-school teacher'],
    yes: ['Hai mươi năm đứng lớp, tôi biết cách làm một đám đông im lặng.', 'Twenty years of teaching. I know how to quiet a crowd.'],
    no: ['Tôi chỉ quen cầm phấn thôi. Tôi sẽ làm vướng chân mọi người.', 'I\'m used to chalk. I would only be in the way.'],
    meh: ['Tôi sẽ cố hết sức.', 'I\'ll do my best.'],
    gossip: ['Thầy Quang nói ai cũng nghe, kể cả ông Vĩnh.', 'Everyone listens to Teacher Quang, even Mr. Vĩnh.'] }),
  c('tram', 'Trâm', 'Trâm', 5, 3, { str: .25, spd: .5, nerve: .25, tech: .55, med: .1, talk: .75, aim: .1 }, {
    role: ['Người nổi tiếng trên mạng', 'Influencer'],
    yes: ['Nói trước đám đông là nghề của em mà.', 'Talking to a crowd is literally my job.'],
    no: ['Anh chị điên hả? Em không xuống dưới đó đâu.', 'Are you insane? I\'m not going down there.'],
    meh: ['Ờ thì... cũng được. Nhưng có gì là em chạy đó.', 'I guess... But if anything moves, I run.'],
    gossip: ['Con Trâm quay phim suốt ngày, được cái ai cũng biết mặt nó.', 'Trâm films all day long, but at least everyone knows her face.'] }),
  c('huy', 'Huy', 'Huy', 6, 3, { str: .3, spd: .6, nerve: .45, tech: .85, med: .05, talk: .25, aim: .5 }, {
    role: ['Sinh viên năm nhất, chơi drone', 'First-year student, flies drones'], unharmed: true,
    yes: ['Mấy món đồ điện tử cứ đưa em.', 'Anything with a circuit, give it to me.'],
    no: ['Em... em chưa từng làm chuyện này bao giờ.', 'I... I\'ve never done anything like this.'],
    meh: ['Để em thử xem sao.', 'Let me have a go.'],
    gossip: ['Thằng Huy nhát người lạ, mà máy móc gì nó cũng tháo ra ráp lại được.', 'Huy is shy, but he can take any gadget apart and put it back.'] }),
];

export const DUY = c('duy', 'Duy', 'Duy', 7, 1, { str: .5, spd: .55, nerve: .55, tech: .5, med: .2, talk: .55, aim: .35 }, {
  role: ['Bạn thân, tòa đối diện', 'Best friend, opposite tower'], unharmed: true, yes: ['', ''], no: ['', ''], meh: ['', ''], gossip: ['', ''] });

export const byKey = Object.fromEntries([...CAST, DUY].map((x) => [x.key, x]));

/** What this person says when asked to do a job that needs `skill`. */
export function hint(key, skill) {
  const who = byKey[key];
  if (who.bluff) return who.yes;
  const v = who.stats[skill];
  return v >= 0.68 ? who.yes : v <= 0.4 ? who.no : who.meh;
}

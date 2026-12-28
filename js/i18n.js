let lang = 'vi';
try { lang = localStorage.getItem('tl-lang') || (navigator.language?.startsWith('vi') ? 'vi' : navigator.language?.startsWith('en') ? 'en' : 'vi'); } catch { /* private mode */ }
export const getLang = () => lang;
export function setLang(l) { lang = l; try { localStorage.setItem('tl-lang', l); } catch { /* private mode */ } document.documentElement.lang = l; }
/** Pick the current language from a [vi, en] pair. */
export const L = (pair) => (pair ? pair[lang === 'en' ? 1 : 0] : '');

const UI = {
  title: ['Những sinh mạng nhỏ bé', 'Tiny Lives'],
  tagline: ['Một đêm. Hai tòa chung cư. Bạn chỉ biết những gì người khác kể.', 'One night. Two towers. You only know what others tell you.'],
  start: ['Bắt đầu đêm nay', 'Begin the night'], skip: ['Bỏ qua mở đầu', 'Skip the prologue'], next: ['Tiếp', 'Continue'],
  headphones: ['Nên đeo tai nghe: tiếng gõ cửa và chuông điện thoại đều quan trọng.', 'Best with headphones. Knocks and rings matter.'],
  v_window: ['Cửa sổ', 'Window'], v_desk: ['Bàn điện thoại', 'Phone desk'], v_tv: ['Tivi', 'Television'], v_door: ['Cửa phòng', 'Front door'],
  left: ['Quay sang trái', 'Turn left'], right: ['Quay sang phải', 'Turn right'],
  pause: ['Tạm dừng', 'Pause'], paused: ['Đang tạm dừng', 'Paused'], pausedSub: ['Khi tạm dừng, bạn không thể chọn hay quan sát.', 'While paused you cannot choose or observe.'], resume: ['Tiếp tục', 'Resume'],
  sound: ['Âm thanh', 'Sound'], notebook: ['Sổ tay', 'Notebook'], close: ['Đóng', 'Close'],
  binoOn: ['Cầm ống nhòm', 'Use binoculars'], binoOff: ['Bỏ ống nhòm', 'Lower binoculars'],
  open: ['Mở cửa', 'Open the door'], peep: ['Nhìn qua mắt mèo', 'Look through the peephole'], unpeep: ['Rời mắt mèo', 'Step back'],
  reinforce: ['Chèn thêm đồ vào cửa', 'Brace the door'], reinforcing: ['Đang chèn cửa...', 'Bracing the door...'], braced: ['Cửa đã chèn kín', 'Door fully braced'],
  callN: ['Gọi hàng xóm', 'Call a neighbour'], callD: ['Gọi cho Duy', 'Call Duy'], callV: ['Gọi sang tòa bên kia', 'Call the other tower'], answer: ['Nhấc máy', 'Pick up'],
  noFriend: ['Không còn ai nhấc máy', 'Nobody picks up any more'], noNeighbour: ['Không còn ai đáp lại', 'Nobody answers any more'],
  tvOn: ['Nghe bản tin', 'Watch the bulletin'], tvWait: ['Chưa có tin mới', 'No new bulletin yet'], tvDead: ['Mất điện', 'No power'], tvAgain: ['Xem lại bản tin', 'Watch it again'], tvTag: ['TIN KHẨN CẤP', 'EMERGENCY BROADCAST'],
  hearNews: ['Nghe tin mới', 'Hear the news'], talkTo: ['Nói chuyện với', 'Talk to'], myRoom: ['Trong phòng bạn', 'In your room'], inRoom: ['Đang ở trong phòng bạn', 'Here in your room'], byVoice: ['Tối quá, chỉ nhận ra giọng nói', 'Too dark. You only know the voice'],
  tip_room: ['Người trong phòng muốn nói chuyện. Quay sang phía tivi rồi bấm vào họ.', 'Your guest wants to talk. Turn towards the television and click on them.'], tip_dark: ['Hành lang tối om. Từ giờ bạn chỉ thấy bóng người ngoài cửa.', 'The corridor is pitch dark. From now on you only see shapes at the door.'],
  nobody: ['Hành lang vắng tanh.', 'The corridor is empty.'],
  who: ['Bạn cử ai?', 'Who do you send?'], back: ['Chọn cách khác', 'Choose differently'], nobodyFree: ['Không còn ai rảnh để làm việc này', 'Nobody is free to do this'],
  gossip: ['Cô Hạnh nói', 'Aunt Hạnh says'], whatNow: ['Bạn cần gì?', 'What do you need?'], endTalk: ['Kết thúc', 'End'], leave: ['Không trả lời, quay đi', 'Say nothing and turn away'],
  needMeds: ['Cần thuốc', 'Needs medicine'], needGuns: ['Cần súng', 'Needs a gun'],
  nb_mine: ['Tòa của mình (nghe kể)', 'My tower (hearsay)'], nb_other: ['Tòa bên kia (tận mắt)', 'Other tower (seen)'],
  nb_never: ['chưa có tin', 'no word yet'], nb_people: ['người', 'people'], nb_dead: ['zombie', 'zombies'], nb_wall: ['rào', 'wall'],
  nb_w1: ['rào yếu', 'weak wall'], nb_w2: ['rào vừa', 'fair wall'], nb_w3: ['rào chắc', 'solid wall'], nb_mut: ['có con lạ', 'something odd'],
  nb_facts: ['Điều đã biết', 'What I know'], nb_none: ['Chưa biết gì cả.', 'Nothing yet.'], nb_jobs: ['Đang chờ tin', 'Waiting on'], nb_noJobs: ['Không ai đang làm nhiệm vụ.', 'Nobody is out on a job.'],
  nb_log: ['Nhật ký', 'Log'], nb_stock: ['Trong kho', 'In store'], nb_food: ['Lương thực', 'Food'], nb_meds: ['Thuốc', 'Medicine'], nb_guns: ['Súng', 'Guns'], ground: ['Trệt', 'G'],
  f0: ['gần hết', 'almost gone'], f1: ['ít', 'low'], f2: ['tạm đủ', 'enough'], f3: ['nhiều', 'plenty'], none: ['không có', 'none'],
  ago: ['phút trước', 'min ago'], missedDoor: ['Có người gõ cửa rồi bỏ đi.', 'Someone knocked, then left.'], missedPhone: ['Điện thoại ngừng reo.', 'The phone stopped ringing.'],
  t_fact: ['Đã ghi vào sổ', 'Noted'], t_floor: ['Đã quan sát tầng', 'Observed floor'], t_power: ['Cúp điện. Cả thành phố tối đen.', 'The power is out. The whole city goes dark.'],
  t_bash: ['Chúng đang phá cửa phòng bạn!', 'They are breaking down your door!'], t_braced: ['Cánh cửa chắc hơn rồi.', 'The door is sturdier now.'],
  m_floor: ['tầng', 'floor'], m_zombie: ['đã hóa zombie', 'has turned'], m_stairs: ['đang đi cầu thang', 'on the stairs'], m_run: ['đang chạy', 'running'], m_walk: ['đang đi lại', 'walking'],
  m_locked: ['tự nhốt mình trong phòng', 'locked in'], m_phone: ['đang nói chuyện với bạn', 'talking to you'], m_wave: ['đang vẫy tay với bạn', 'waving at you'], m_build: ['đang chặn cầu thang', 'blocking the stairs'],
  j_check: ['đang kiểm tra vết cắn', 'checking for bites'], j_inspect: ['đang kiểm tra vết cắn', 'checking for bites'], j_build: ['đang củng cố rào chắn', 'reinforcing the barricade'],
  j_gather: ['đang đi báo từng nhà', 'going door to door'], j_recruit: ['đang rủ người vào đội', 'recruiting'], j_meet: ['đang đi nói chuyện', 'talking it over'], j_care: ['đang chăm người bị thương', 'tending the injured'],
  j_guide: ['đang làm theo chỉ dẫn của bạn', 'following your directions'], j_ambush: ['đang phục kích', 'lying in wait'], j_lead: ['đang đi dụ bầy zombie', 'leading the pack away'],
  j_rest: ['đang nghỉ một chút', 'resting'], j_hide: ['đang núp trong phòng', 'hiding indoors'], m_alone: ['một mình', 'alone'], m_with: ['cùng {n} người', 'with {n} others'],
  crew: ['Đội của Duy: {n} người, chưa tính Duy. Càng đông làm càng nhanh.', 'Duy\'s team: {n}, plus Duy. More hands, faster work.'], crewNone: ['Duy đang có một mình. Việc gì cũng sẽ rất lâu.', 'Duy is on their own. Everything will take a long time.'], atIt: ['Duy đang làm việc này', 'Duy is already on it'],
  m_window: ['đang nhìn xuống đường', 'watching the street'], m_text: ['đang nhắn tin', 'texting'], m_listen: ['đang nghe ngóng ngoài cửa', 'listening at the door'],
  m_nervous: ['đang bồn chồn', 'on edge'], m_think: ['đang suy nghĩ', 'thinking'], m_chat: ['đang nói chuyện với hàng xóm', 'talking to a neighbour'],
  m_fight: ['đang chống trả', 'fighting back'], m_cower: ['đang trốn', 'hiding'], m_idle: ['đang đứng yên', 'standing still'], m_sick: ['trông không ổn', 'looking unwell'],
  tip_window: ['Đây là tòa bên kia. Cầm ống nhòm và rê chuột để nhìn rõ từng tầng.', 'That is the other tower. Use the binoculars and drag to study each floor.'],
  tip_turn: ['Bấm ← → để quay mặt trong phòng.', 'Press ← → to turn around the room.'],
  tip_knock: ['Có người gõ cửa. Quay sang cửa phòng trước khi họ bỏ đi.', 'Someone is knocking. Turn to the door before they leave.'],
  tip_ring: ['Điện thoại reo. Quay sang bàn để nhấc máy.', 'The phone is ringing. Turn to the desk to answer.'],
  e_survived: ['người sống sót ở cả hai tòa', 'survivors across both towers'], e_mine: ['Tòa của bạn', 'Your tower'], e_other: ['Tòa bên kia', 'Other tower'], e_people: ['Những người bạn đã gặp', 'The people you met'],
  e_log: ['Chuyện gì đã thật sự xảy ra', 'What really happened'], e_again: ['Chơi lại một đêm khác', 'Play another night'], e_missed: ['Bạn đã không trả lời.', 'You did not answer.'], e_ending: ['Kết thúc', 'Ending'],
  alive: ['sống', 'alive'], lost: ['đã mất', 'lost'], turned: ['đã hóa zombie', 'turned'], pending: ['Chưa kịp có kết quả.', 'The night ended first.'],
  loading: ['Đang chuẩn bị đêm nay...', 'Preparing the night...'], error: ['Không tải được game. Hãy thử tải lại trang.', 'The game could not load. Please reload the page.'],
};
export const T = (k) => L(UI[k]) || k;

export const PROLOGUE = [
  { bg: 'tv', on: true, clock: '19:00', t: ['Bản tin bảy giờ nói về một đại dịch khiến người ta hung dữ bất thường. Chính quyền khuyên mọi người ở yên trong nhà, tránh người lạ.', 'The seven o\'clock news talks of a pandemic that makes people violent. The authorities say to stay home and avoid strangers.'] },
  { bg: 'tv', clock: '19:20', t: ['Lại trò gì đó của chính phủ. Bạn tắt tivi, kéo chăn qua đầu.', 'Another government stunt. You switch off the TV and pull the blanket over your head.'] },
  { bg: 'door', clock: '21:35', t: ['Tiếng ồn dựng bạn dậy. Tiếng chân, tiếng người la, tiếng cửa đập từ các tầng dưới. Bạn không ra xem. Chuyện của người ta.', 'Noise wakes you. Footsteps, shouting, doors slamming on the floors below. You don\'t go and look. It\'s their business.'] },
  { bg: 'desk', clock: '21:40', t: ['Gia đình bỏ bạn từ lâu. Bạn bè chỉ còn đúng một người, hồi đại học. Bạn ra cửa sổ ngắm đường cho đỡ chán.', 'Your family left long ago. One friend remains, from college. You go to the window to watch the street, out of boredom.'] },
  { bg: 'window', clock: '21:46', t: ['Vài người đi vẹo vọ tiến vào tòa nhà đối diện. Dáng đi không giống con người. Chúng phá cửa phòng bảo vệ. Ông bảo vệ chống trả, rồi bị vồ xuống và cắn.', 'A few figures lurch into the tower opposite. Nothing human walks like that. They break into the guard\'s booth. The guard fights back, then they drag him down and bite.'], zoom: true },
  { bg: 'desk', clock: '21:49', who: 'duy', ring: true, t: ['Mày thấy không? Mày thấy ông bảo vệ không? Tao ở tòa đối diện nè, tầng 7! Ở đây không ai biết chuyện gì hết. Tao sợ quá. Mày giúp tao với!', 'Did you see that? Did you see the guard? I\'m in the tower across from you, floor 7! Nobody here knows what\'s happening. I\'m scared. Please, help me!'] },
  { bg: 'window', clock: '21:58', choice: true, t: ['Tiếng la hét lúc nãy là từ dưới chân bạn. Tòa của bạn cũng đã có chúng, ngay tầng trệt. Bạn ở tầng cao nhất, căn xa nhất.', 'The screams you heard came from beneath your own feet. They are in your tower too, on the ground floor. You are on the top floor, in the farthest flat.'] },
];
export const FATE = {
  a: ['Mặc kệ số phận', 'Leave it to fate'], b: ['Phải sống, và cứu càng nhiều người càng tốt', 'Stay alive, and save as many as you can'],
};
export const ENDINGS = {
  fate: { n: ['Người bình thường', 'Just a person'], t: ['Bạn kéo rèm lại. Dù thế giới có tận thế, bạn vẫn chỉ là một con người bình thường. Điện thoại reo thêm mười một hồi rồi thôi. Bạn chấp nhận số phận định sẵn.', 'You draw the curtain. Even if the world ends, you are only an ordinary person. The phone rings eleven more times, then stops. You accept the fate you were given.'] },
  dark: { n: ['Hai tòa nhà tối', 'Two dark towers'], t: ['Cửa phòng bạn vỡ. Ở bên kia đường, từng ô cửa sổ lần lượt tắt. Khi trời sáng, đoàn xe đi ngang qua mà không thấy ai để dừng lại.', 'Your door gives way. Across the street the windows go out one by one. At dawn the convoy drives past, seeing no one to stop for.'] },
  light: { n: ['Ngọn đèn bên kia', 'The light across the street'], t: ['Cửa phòng bạn vỡ. Nhưng bên kia đường, vẫn còn người thức. Họ sống được tới lúc trời sáng nhờ một người ở cửa sổ mà đa số chưa từng gặp.', 'Your door gives way. But across the street the lights stay on. They live to see the morning because of someone in a window most of them never met.'] },
  sad: { n: ['Bình minh vắng người', 'An empty sunrise'], t: ['Quân đội tới. Họ hỏi tòa này còn bao nhiêu người, và bạn mất một lúc lâu mới trả lời được. Bạn sống. Hành lang rất yên.', 'The army arrives. They ask how many are left, and it takes you a long time to answer. You lived. The corridor is very quiet.'] },
  good: { n: ['Trời sáng', 'Daybreak'], t: ['Quân đội tới. Người ta dìu nhau xuống cầu thang, bước qua những rào chắn họ đã tự tay dựng. Có người bạn chưa biết tên nắm tay bạn thật chặt.', 'The army arrives. People help each other down the stairs, over the walls they built themselves. Someone whose name you never learned holds your hand tightly.'] },
  best: { n: ['Những sinh mạng nhỏ bé', 'Tiny lives'], t: ['Hai tòa nhà đổ ra đường cùng một lúc. Người ta gọi tên nhau, đếm nhau, rồi khóc. Lần đầu tiên trong nhiều năm, bạn biết tên tất cả hàng xóm của mình.', 'Both towers pour into the street at once. People call names, count heads, and cry. For the first time in years, you know the name of every neighbour.'] },
  duyYes: ['Duy đứng bên kia đường, vẫy tay như một đứa ngốc.', 'Duy stands across the street, waving like an idiot.'],
  duyNo: ['Bạn vẫn giữ số máy của Duy. Thỉnh thoảng bạn gọi, chỉ để nghe nó reo.', 'You keep Duy\'s number. Sometimes you call it, just to hear it ring.'],
  hanhNo: ['Trước cửa phòng cô Hạnh có người đã đặt một chén cháo.', 'Someone has left a bowl of porridge at Aunt Hạnh\'s door.'],
  naYes: ['Bé Na ngủ suốt trên vai bạn, không hề hay trời đã sáng.', 'Little Na sleeps on your shoulder, unaware that it is morning.'],
};

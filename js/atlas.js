// The film before the prologue: a map of Europe, for those who do not know how the war came to the beach. What is told and when, where every arrow runs, and where the camera looks.
// Places are written as [degrees east, degrees north]. The drawing is done in view/atlas.js; nothing in here knows about graphics, so the tests can read it.
import { STORY, pick, lang } from './i18n.js';

const RAD = Math.PI / 180, E2 = 0.00669438, EC = Math.sqrt(E2), qOf = (f) => { const s = Math.sin(f); return (1 - E2) * (s / (1 - E2 * s * s) - Math.log((1 - EC * s) / (1 + EC * s)) / (2 * EC)); }, QP = qOf(Math.PI / 2), LAT0 = 52 * RAD, B1 = Math.asin(qOf(LAT0) / QP), RQ = 63.78137 * Math.sqrt(QP / 2), DD = (63.78137 * Math.cos(LAT0)) / Math.sqrt(1 - E2 * Math.sin(LAT0) ** 2) / (RQ * Math.cos(B1));
/** A place on the sheet, in hundreds of kilometres east and north of 52 N 15 E: equal areas stay equal. tools/bake/atlas.py lays out the map the same way. */
export function place([lon, lat]) { const l = (lon - 15) * RAD, b = Math.asin(qOf(lat * RAD) / QP), k = RQ * Math.sqrt(2 / (1 + Math.sin(B1) * Math.sin(b) + Math.cos(B1) * Math.cos(b) * Math.cos(l))); return [k * DD * Math.cos(b) * Math.sin(l), (k / DD) * (Math.cos(B1) * Math.sin(b) - Math.sin(B1) * Math.cos(b) * Math.cos(l))]; }

/** Every arrow: the way it goes, how wide it is (hundreds of kilometres), whose it is, and whether it is only dots: from the air, or not yet certain. */
export const ARROWS = {
  silesia: { p: [[15.0, 51.5], [17.3, 51.45], [19.3, 51.65], [20.75, 52.1]], w: 0.62 }, prussia: { p: [[20.5, 54.35], [20.9, 53.6], [21.35, 52.65]], w: 0.5 }, galicia: { p: [[17.6, 49.95], [19.9, 50.05], [22.0, 49.95], [23.6, 49.85]], w: 0.5 }, corridor: { p: [[15.4, 53.55], [17.2, 53.6], [18.75, 53.3]], w: 0.42 },
  redwest: { p: [[28.9, 53.8], [26.4, 53.3], [24.2, 52.5]], w: 0.5, of: 'su' }, redsouth: { p: [[28.4, 49.4], [26.4, 49.45], [24.7, 49.75]], w: 0.44, of: 'su' },
  jutland: { p: [[9.7, 53.6], [9.25, 55.0], [9.5, 56.7]], w: 0.42 }, oslo: { p: [[10.5, 54.5], [11.1, 56.3], [10.9, 57.8], [10.65, 59.6]], w: 0.42 }, narvik: { p: [[7.9, 53.9], [5.2, 56.3], [3.6, 59.2], [3.9, 61.9], [7.0, 64.4], [11.2, 66.7], [15.9, 68.3]], w: 0.55 }, trondheim: { p: [[5.2, 63.0], [7.4, 63.75], [10.1, 63.45]], w: 0.34 },
  holland: { p: [[7.9, 52.15], [6.2, 52.1], [4.7, 51.95]], w: 0.36 }, belgium: { p: [[7.1, 51.15], [5.6, 50.95], [4.1, 50.95]], w: 0.36 }, ardennes: { p: [[7.8, 50.15], [5.9, 49.85], [4.4, 49.65], [2.7, 49.85], [1.75, 50.3], [1.95, 50.95]], w: 0.5 }, paris: { p: [[4.2, 49.6], [3.3, 49.3], [2.5, 48.9]], w: 0.4 }, lyon: { p: [[2.9, 48.4], [4.1, 47.3], [4.75, 45.9]], w: 0.4 }, bordeaux: { p: [[1.7, 48.45], [0.5, 47.1], [-0.5, 45.0]], w: 0.4 },
  london: { p: [[2.3, 50.45], [1.3, 51.0], [0.05, 51.5]], w: 0.26, air: 1 }, coventry: { p: [[3.9, 51.5], [1.9, 52.35], [-1.3, 52.45]], w: 0.26, air: 1 },
  belgrade: { p: [[15.4, 47.0], [16.4, 45.9], [18.3, 45.2], [20.3, 44.85]], w: 0.48 }, skopje: { p: [[23.5, 43.0], [22.4, 42.5], [21.5, 42.0]], w: 0.4 }, athens: { p: [[23.6, 42.0], [22.7, 40.8], [22.3, 39.5], [23.5, 38.15]], w: 0.48 },
  leningrad: { p: [[21.2, 54.9], [23.8, 56.4], [27.0, 57.7], [29.6, 59.45]], w: 0.95 }, moscow: { p: [[21.6, 52.9], [26.0, 53.7], [31.0, 54.7], [34.0, 55.1], [36.7, 55.6]], w: 1.3 }, ukraine: { p: [[22.9, 50.5], [27.0, 50.5], [30.6, 50.1], [34.6, 48.9], [38.6, 47.5]], w: 1.05 },
  stalingrad: { p: [[36.6, 49.9], [39.6, 49.9], [42.2, 49.1], [44.1, 48.75]], w: 0.95 }, caucasus: { p: [[39.3, 47.5], [41.0, 46.0], [43.4, 44.2]], w: 0.75 },
  redvolga: { p: [[45.6, 49.5], [42.0, 48.2], [38.5, 47.9], [34.6, 47.9], [31.6, 47.5], [29.3, 47.2]], w: 1.2, of: 'su' }, redkiev: { p: [[38.9, 51.9], [35.4, 51.3], [30.8, 50.5], [28.2, 50.1], [25.9, 49.75]], w: 1.2, of: 'su' }, redsmolensk: { p: [[37.6, 55.6], [34.4, 55.1], [31.2, 54.8]], w: 1.0, of: 'su' }, rednarva: { p: [[31.9, 59.8], [30.2, 59.2], [28.5, 58.9]], w: 0.75, of: 'su' },
  sicily: { p: [[9.9, 35.9], [11.9, 36.7], [13.9, 37.3]], w: 0.5, of: 'al' }, rome: { p: [[15.9, 38.6], [15.6, 40.3], [13.1, 41.7]], w: 0.5, of: 'al' },
  america: { p: [[-23.5, 46.8], [-16.5, 49.5], [-10.0, 50.9], [-3.4, 51.5]], w: 0.95, of: 'al' }, canada: { p: [[-24.5, 53.0], [-16.5, 55.3], [-9.5, 55.9], [-4.6, 55.7]], w: 0.8, of: 'al' },
  norway: { p: [[-2.3, 57.3], [1.6, 58.6], [5.6, 59.0]], w: 0.42, of: 'al', air: 1 }, calais: { p: [[0.15, 51.45], [1.15, 51.1], [1.95, 50.65]], w: 0.3, of: 'al', air: 1 }, normandy: { p: [[-1.45, 51.15], [-1.1, 50.35], [-0.65, 49.25]], w: 0.3, of: 'al', air: 1 }, brittany: { p: [[-4.0, 50.55], [-4.05, 49.6], [-3.65, 48.5]], w: 0.3, of: 'al', air: 1 },
};
/** The fortified coast the Germans were building, from Denmark to Spain. */
export const WALL = [[8.0, 57.1], [7.97, 55.6], [8.3, 54.4], [7.0, 53.7], [5.2, 53.4], [4.5, 52.6], [3.95, 51.85], [3.3, 51.43], [2.55, 51.16], [1.82, 51.0], [1.53, 50.87], [1.53, 50.6], [1.48, 50.22], [1.3, 50.08], [0.75, 49.91], [0.18, 49.74], [0.03, 49.6], [0.06, 49.42], [-0.25, 49.32], [-0.6, 49.37], [-0.98, 49.42], [-1.2, 49.5], [-1.25, 49.7], [-1.6, 49.69], [-1.96, 49.72], [-1.83, 49.38], [-1.62, 49.05], [-1.6, 48.7], [-2.05, 48.69], [-2.7, 48.6], [-3.1, 48.88], [-3.7, 48.76], [-4.4, 48.69], [-4.82, 48.5], [-4.78, 48.2], [-4.6, 47.98], [-4.3, 47.79], [-3.5, 47.72], [-3.0, 47.48], [-2.5, 47.3], [-2.15, 47.05], [-1.9, 46.6], [-1.35, 46.2], [-1.25, 45.6], [-1.28, 44.7], [-1.5, 43.6]];

/** Who stands where on the eastern front, from the Gulf of Finland to the Caucasus. First the Germans going east, then the Red Army driving them back. */
export const FRONT = {
  west: [
    [[20.6, 56.6], [21.1, 55.9], [22.6, 55.05], [22.8, 54.4], [22.6, 53.9], [21.9, 53.5], [21.7, 53.1], [23.2, 52.3], [23.6, 51.5], [24.1, 50.6], [22.8, 49.9], [22.9, 49.0], [24.9, 47.9], [26.6, 48.2], [27.5, 47.4], [28.2, 45.5], [29.8, 45.2]], // 22 June 1941
    [[24.5, 59.6], [26.8, 58.4], [28.4, 57.8], [30.0, 56.2], [30.6, 55.1], [31.2, 54.2], [30.2, 53.0], [28.5, 51.6], [29.8, 50.3], [28.6, 48.9], [29.0, 47.6], [30.3, 46.2], [31.0, 45.5]], // the middle of July
    [[29.9, 60.0], [31.2, 59.5], [31.4, 58.0], [32.3, 56.6], [33.2, 55.0], [33.6, 53.2], [34.4, 51.6], [35.2, 50.0], [35.3, 48.2], [35.6, 46.3], [33.4, 45.6]], // the end of September
    [[29.8, 60.05], [31.0, 59.75], [32.2, 59.0], [31.6, 58.0], [33.2, 57.1], [35.9, 56.95], [37.2, 56.3], [36.7, 55.6], [37.6, 54.2], [38.3, 53.2], [37.2, 51.6], [37.6, 50.0], [38.6, 48.4], [38.9, 47.1], [36.8, 45.4], [34.5, 44.2], [33.0, 43.8]], // 5 December
    [[29.8, 60.05], [31.0, 59.75], [32.2, 59.0], [31.6, 58.0], [32.6, 56.9], [34.6, 56.3], [34.4, 54.9], [36.0, 53.2], [39.1, 51.8], [40.5, 50.0], [42.8, 49.7], [44.55, 48.95], [44.3, 47.6], [44.9, 46.2], [45.0, 43.9], [43.4, 43.3], [39.6, 44.3], [37.6, 44.4], [34.5, 44.0], [33.0, 43.8]], // November 1942
  ],
  east: [
    [[29.8, 60.05], [31.0, 59.75], [32.0, 59.0], [31.4, 58.0], [30.8, 56.6], [33.0, 55.2], [34.4, 53.8], [36.6, 53.3], [35.0, 51.9], [36.6, 50.3], [38.6, 49.0], [38.8, 47.3], [37.6, 46.2], [37.4, 44.6], [34.5, 44.0], [33.0, 43.8]], // March 1943
    [[29.6, 60.05], [30.8, 59.6], [31.2, 58.4], [29.9, 56.4], [30.6, 55.1], [31.2, 54.3], [30.6, 52.9], [29.4, 51.6], [28.9, 50.4], [31.0, 49.3], [33.4, 48.2], [34.2, 47.4], [33.6, 46.4], [33.6, 45.2], [33.0, 43.8]], // December 1943
    [[28.0, 59.8], [28.1, 59.2], [27.6, 58.5], [28.3, 57.7], [28.8, 56.6], [29.6, 55.8], [30.5, 55.3], [31.1, 54.5], [30.9, 53.7], [29.9, 53.0], [29.3, 52.3], [27.4, 51.9], [24.9, 51.5], [24.9, 50.4], [25.2, 49.5], [25.0, 48.5], [26.2, 47.6], [27.5, 47.3], [29.0, 46.9], [30.3, 46.3], [30.9, 45.6]], // the beginning of June 1944
  ],
};

/** What is printed on the sheet: [Vietnamese, English], where, how high the capitals are, and the slant. `on`: the land it stands on, which may be painted dark under it. */
export const NAMES = [
  { t: ['ĐỨC', 'GERMANY'], at: [10.5, 51.25], h: 0.72, gap: [0.5, 0.26], on: 'de' }, { t: ['BA LAN', 'POLAND'], at: [20.9, 50.95], h: 0.4, gap: 0.24, on: 'plw' }, { t: ['LIÊN XÔ', 'SOVIET UNION'], at: [41.6, 57.2], h: 1.05, gap: 0.4, on: 'su', a: -0.2 }, { t: ['PHÁP', 'FRANCE'], at: [1.75, 47.85], h: 0.6, gap: 0.4, on: 'fr' }, { t: ['ANH', 'BRITAIN'], at: [-1.35, 52.75], h: 0.46, gap: 0.16, on: 'gb' }, { t: ['Ý', 'ITALY'], at: [12.2, 43.2], h: 0.42, gap: 0.2, on: 'it', a: -0.62 }, { t: ['TÂY BAN NHA', 'SPAIN'], at: [-3.7, 40.1], h: 0.56, gap: 0.3 }, { t: ['BỒ ĐÀO NHA', 'PORTUGAL'], at: [-8.2, 39.6], h: 0.24, gap: 0.08, a: 1.35 },
  { t: ['NA UY', 'NORWAY'], at: [8.9, 61.3], h: 0.42, gap: 0.24, on: 'no', a: 0.5 }, { t: ['ĐAN MẠCH', 'DENMARK'], at: [9.15, 56.25], h: 0.19, gap: 0.03, on: 'dk' }, { t: ['THỤY ĐIỂN', 'SWEDEN'], at: [15.4, 62.6], h: 0.42, gap: 0.26, a: 1.15 }, { t: ['PHẦN LAN', 'FINLAND'], at: [26.2, 63.0], h: 0.42, gap: 0.2, on: 'fi', a: -0.12 }, { t: ['HÀ LAN', 'NETHERLANDS'], at: [5.75, 52.4], h: 0.16, gap: 0.01, on: 'nl' }, { t: ['BỈ', 'BELGIUM'], at: [4.75, 50.62], h: 0.18, gap: 0.03, on: 'be' }, { t: ['THỤY SĨ', 'SWITZERLAND'], at: [8.1, 46.85], h: 0.15, gap: 0.02 }, { t: ['ÁO', 'AUSTRIA'], at: [14.3, 47.55], h: 0.25, gap: 0.14, on: 'at' }, { t: ['TIỆP KHẮC', 'CZECHOSLOVAKIA'], at: [15.75, 49.45], h: 0.2, gap: 0.03, on: 'cz', a: -0.14 },
  { t: ['HUNGARY', 'HUNGARY'], at: [19.3, 47.1], h: 0.26, gap: 0.08, on: 'hu', a: 0.1 }, { t: ['ROMANIA', 'ROMANIA'], at: [25.0, 45.7], h: 0.36, gap: 0.16, on: 'ro' }, { t: ['NAM TƯ', 'YUGOSLAVIA'], at: [18.7, 43.95], h: 0.29, gap: 0.09, on: 'yu', a: -0.5 }, { t: ['BULGARIA', 'BULGARIA'], at: [25.1, 42.65], h: 0.25, gap: 0.08, on: 'bg' }, { t: ['HY LẠP', 'GREECE'], at: [21.9, 39.5], h: 0.25, gap: 0.05, on: 'gr', a: -0.7 }, { t: ['ALBANIA', 'ALBANIA'], at: [20.05, 41.0], h: 0.12, gap: 0, on: 'al', a: -1.4 }, { t: ['THỔ NHĨ KỲ', 'TURKEY'], at: [33.0, 39.2], h: 0.62, gap: 0.4, a: -0.24 }, { t: ['IRELAND', 'IRELAND'], at: [-8.0, 53.1], h: 0.24, gap: 0.06, a: 0.3 }, { t: ['ESTONIA', 'ESTONIA'], at: [25.7, 58.75], h: 0.17, gap: 0.04, on: 'ee' }, { t: ['LATVIA', 'LATVIA'], at: [25.4, 56.85], h: 0.18, gap: 0.06, on: 'lv' }, { t: ['LITVA', 'LITHUANIA'], at: [23.75, 55.4], h: 0.17, gap: 0.05, on: 'lt' },
  { t: ['NORMANDIE', 'NORMANDY'], at: [-0.1, 48.82], h: 0.15, gap: 0.3, on: 'fr', late: 'normandy' },
  { t: ['Đại Tây Dương', 'Atlantic Ocean'], at: [-14.5, 44.4], h: 0.62, sea: 1, a: 0.3 }, { t: ['Biển Bắc', 'North Sea'], at: [2.7, 56.1], h: 0.42, sea: 1 }, { t: ['Biển Baltic', 'Baltic Sea'], at: [18.7, 55.85], h: 0.25, sea: 1, a: 0.5 }, { t: ['Địa Trung Hải', 'Mediterranean Sea'], at: [5.9, 39.6], h: 0.42, sea: 1, a: 0.06 }, { t: ['Biển Đen', 'Black Sea'], at: [34.2, 43.2], h: 0.46, sea: 1, a: -0.22 }, { t: ['Biển Manche', 'English Channel'], at: [-2.7, 49.98], h: 0.17, sea: 1, a: 0.28 }, { t: ['Biển Na Uy', 'Norwegian Sea'], at: [2.0, 65.5], h: 0.5, sea: 1, a: 0.5 },
];
/** Towns: a ring and a name. `l`: the name stands to the left. */
export const TOWNS = [
  { t: 'Berlin', at: [13.4, 52.52], on: 'de', big: 1 }, { t: ['Warszawa', 'Warsaw'], at: [21.02, 52.23], on: 'plw', big: 1 }, { t: 'Paris', at: [2.35, 48.86], on: 'fr', big: 1 }, { t: 'London', at: [-0.12, 51.5], on: 'gb', big: 1, l: 1 }, { t: ['Moskva', 'Moscow'], at: [37.62, 55.75], on: 'su', big: 1 }, { t: 'Leningrad', at: [30.35, 59.94], on: 'su', big: 1 }, { t: 'Stalingrad', at: [44.5, 48.72], on: 'su', big: 1 }, { t: 'Kiev', at: [30.52, 50.45], on: 'su', big: 1 }, { t: 'Oslo', at: [10.75, 59.91], on: 'no' }, { t: 'Narvik', at: [17.4, 68.43], on: 'no', l: 1 }, { t: 'København', at: [12.55, 55.68], on: 'dk' }, { t: ['Viên', 'Vienna'], at: [16.37, 48.2], on: 'at' }, { t: ['Praha', 'Prague'], at: [14.43, 50.08], on: 'cz' }, { t: 'Beograd', at: [20.46, 44.8], on: 'yu' }, { t: ['Athens', 'Athens'], at: [23.73, 37.98], on: 'gr' }, { t: ['Roma', 'Rome'], at: [12.5, 41.9], on: 'it' }, { t: 'Minsk', at: [27.56, 53.9], on: 'su' }, { t: 'Smolensk', at: [32.05, 54.78], on: 'su' }, { t: 'Kraków', at: [19.94, 50.06], on: 'plw' }, { t: 'Rostov', at: [39.7, 47.23], on: 'su' },
  { t: 'Dover', at: [1.31, 51.13], on: 'gb', small: 1, l: 1 }, { t: 'Calais', at: [1.86, 50.95], on: 'fr', small: 1 }, { t: 'Portsmouth', at: [-1.09, 50.81], on: 'gb', small: 1, l: 1 }, { t: 'Plymouth', at: [-4.14, 50.38], on: 'gb', small: 1, l: 1 }, { t: 'Le Havre', at: [0.12, 49.49], on: 'fr', small: 1 }, { t: 'Caen', at: [-0.37, 49.18], on: 'fr', small: 1 }, { t: 'Brest', at: [-4.49, 48.39], on: 'fr', small: 1 },
];
/** Strips of paper laid beside the arrows: when it was, and what happened. h: how high one is; tall: where it lies on a narrow screen, if not there. */
export const NOTES = {
  austria: { t: ['Áo · 3.1938', 'Austria · Mar 1938'], at: [10.9, 46.45], h: 0.5, a: -0.05 }, czech: { t: ['Tiệp Khắc · 3.1939', 'Czechoslovakia · Mar 1939'], at: [19.3, 50.75], h: 0.5, a: 0.04 },
  poland: { t: ['1.9.1939', '1 Sept 1939'], at: [16.3, 54.95], h: 0.66, a: 0.05 }, east: { t: ['17.9.1939 · Liên Xô chiếm miền đông', '17 Sept 1939 · Soviets take the east'], at: [29.6, 51.4], tall: [26.8, 47.7], h: 0.38, a: -0.04 },
  nordic: { t: ['9.4.1940', '9 Apr 1940'], at: [4.5, 57.55], h: 0.66, a: -0.05 }, west: { t: ['10.5.1940', '10 May 1940'], at: [8.9, 49.35], h: 0.55, a: 0.04 }, fall: { t: ['Pháp đầu hàng · 22.6.1940', 'France surrenders · 22 June 1940'], at: [2.3, 45.05], h: 0.46, a: -0.04 }, air: { t: ['Không chiến nước Anh · 1940', 'Battle of Britain · 1940'], at: [-3.2, 54.35], h: 0.42, a: 0.04 },
  balkans: { t: ['6.4.1941', '6 Apr 1941'], at: [15.9, 42.7], h: 0.6, a: 0.05 }, barbarossa: { t: ['22.6.1941', '22 June 1941'], at: [17.9, 57.1], h: 0.95, a: 0.05 }, volga: { t: ['Stalingrad · 8.1942 – 2.1943', 'Stalingrad · Aug 1942 – Feb 1943'], at: [43.2, 51.3], h: 0.62, a: 0.05 }, back: { t: ['Mặt trận tháng 6.1944', 'The front, June 1944'], at: [42.4, 53.5], tall: [40.5, 61.4], h: 0.8, a: 0.05 },
  italy: { t: ['Ý · 1943', 'Italy · 1943'], at: [19.0, 37.2], h: 0.6, a: -0.05 }, usa: { t: ['Mỹ', 'USA'], at: [-15.0, 48.35], h: 0.95, a: 0.16 }, canada: { t: ['Canada', 'Canada'], at: [-15.2, 56.75], h: 0.95, a: 0.1 }, wall: { t: ['Tuyến phòng thủ của Đức', 'German coastal defences'], at: [-6.1, 47.15], tall: [-5.4, 45.2], h: 0.4, a: -0.05 },
};
/** The armies waiting in the south of England. */
export const TROOPS = [[-4.0, 50.75], [-3.1, 51.0], [-2.2, 50.95], [-1.3, 51.0], [-0.4, 51.1], [0.5, 51.2], [-2.3, 51.85], [-0.9, 51.95], [0.6, 52.0]];
/** Marks where nobody knew. */
export const ASKED = { norway: [6.6, 60.15], calais: [3.0, 50.45], normandy: [-0.1, 48.55], brittany: [-2.6, 47.95] };
const SOUTH = ['hu', 'ro', 'bg', 'fi', 'ru'], REST = ['lt', 'lv', 'ee', 'bs'];

/** The shots: which line is spoken, how long it stays afterwards, and a list of [when, what...]. When: seconds from the first word, or the words (in both languages) it waits for, or those and some seconds.
 *  hush: the music begins to fade, and is gone when the sea is there.
 *  look: the camera goes to a place, or rides with the head of an arrow; h is how much of the map stands between the upper and the lower edge, in hundreds of kilometres. */
export const SHOTS = [
  { s: 0, lead: 2.0, tail: 0.5, on: [
    [-9, 'look', { at: [14, 52.3], h: 47, tilt: 0.04, now: 1 }], [-1.7, 'look', { at: [12.6, 50.6], h: 15, tilt: 0.3, yaw: 0.05, slow: 1.5 }],
    [['nước Đức', 'Germany'], 'paint', 'de', 'de', [13.4, 52.5], 2.0], [['Áo', 'Austria'], 'paint', 'at', 'oc', [12.6, 48.2], 1.1], [['Áo', 'Austria', 0.3], 'note', 'austria'], [['Tiệp Khắc', 'Czechoslovakia', -0.1], 'paint', 'cz', 'oc', [12.6, 50.3], 1.1], [['Tiệp Khắc', 'Czechoslovakia'], 'paint', 'me', 'oc', [21.5, 55.1], 0.8], [['Tiệp Khắc', 'Czechoslovakia', 0.4], 'paint', 'sk', 'ax', [17.2, 48.6], 1.1], [['Tiệp Khắc', 'Czechoslovakia', 0.5], 'note', 'czech'],
  ] },
  { s: 1, tail: 0.8, on: [
    [-0.6, 'look', { at: [18.6, 52.1], h: 12.5, tilt: 0.42, yaw: -0.08 }], [-0.2, 'clear', [], ['austria', 'czech']], [['tấn công', 'attacked', -0.3], 'arrow', 'silesia', 2.4], [['tấn công', 'attacked', -0.1], 'arrow', 'prussia', 1.8], [['tấn công', 'attacked', 0.1], 'arrow', 'galicia', 2.6], [['tấn công', 'attacked', -0.3], 'arrow', 'corridor', 1.4], [['tấn công', 'attacked', 0.1], 'note', 'poland'], [['tấn công', 'attacked', 0], 'look', { ride: 'silesia', h: 11, tilt: 0.5, yaw: -0.1, off: [0.6, 0.2] }],
    [['tấn công', 'attacked', 0.2], 'paint', 'plw', 'oc', [16.4, 51.6], 2.8], [['tấn công', 'attacked', 0.2], 'paint', 'dz', 'oc', [19, 54.1], 0.8], [['Chiến tranh', 'Second World War', 0.3], 'look', { at: [21.6, 51.9], h: 13.5, tilt: 0.42, yaw: -0.04 }], [['Chiến tranh', 'Second World War', 0.2], 'arrow', 'redwest', 1.5], [['Chiến tranh', 'Second World War', 0.3], 'arrow', 'redsouth', 1.5], [['Chiến tranh', 'Second World War', 0.4], 'paint', 'ple', 'su', [29.5, 52.5], 2.2], [['Chiến tranh', 'Second World War', 0.9], 'note', 'east'],
  ] },
  { s: 2, tail: 0.8, on: [
    [-0.7, 'look', { at: [9.8, 55.6], h: 13, tilt: 0.45, yaw: 0.06 }], [-0.2, 'clear', ['silesia', 'prussia', 'galicia', 'corridor', 'redwest', 'redsouth'], ['poland', 'east']], [0, 'paint', REST, 'su', [30, 57], 1.5], [['Đan Mạch', 'Denmark', -0.9], 'arrow', 'jutland', 1.3], [['Đan Mạch', 'Denmark', -0.6], 'paint', 'dk', 'oc', [9.2, 54.8], 1.4], [['Đan Mạch', 'Denmark', -0.7], 'note', 'nordic'], [['Đan Mạch', 'Denmark', -0.4], 'arrow', 'narvik', 3.4], [['Đan Mạch', 'Denmark', -0.3], 'arrow', 'oslo', 1.8], [['Đan Mạch', 'Denmark', 0.2], 'look', { ride: 'narvik', h: 15.5, tilt: 0.5, yaw: 0.1, off: [1.6, 0.2] }], [['Na Uy', 'Norway', -0.2], 'paint', 'no', 'oc', [7, 58.2], 2.8], [['Na Uy', 'Norway', 0.2], 'arrow', 'trondheim', 1],
  ] },
  { s: 3, tail: 1.1, on: [
    [-0.8, 'look', { at: [6.2, 51.2], h: 10.5, tilt: 0.42, yaw: 0.02 }], [0.2, 'clear', ['jutland', 'oslo', 'narvik', 'trondheim'], ['nordic']], [['Hà Lan', 'Netherlands', -0.5], 'arrow', 'holland', 1.2], [['Hà Lan', 'Netherlands', -0.2], 'paint', 'nl', 'oc', [7.2, 52.3], 1.3], [['Hà Lan', 'Netherlands', -0.3], 'note', 'west'], [['Bỉ', 'Belgium', -0.4], 'arrow', 'belgium', 1.2], [['Bỉ', 'Belgium', -0.2], 'paint', ['be', 'lu'], 'oc', [6.6, 50.4], 1.3], [['Bỉ', 'Belgium', -0.2], 'arrow', 'ardennes', 2.4], [['Bỉ', 'Belgium', 0], 'look', { ride: 'ardennes', h: 9, tilt: 0.52, yaw: 0.08, off: [0.2, -0.5] }],
    [['nước Pháp', 'France', 0.1], 'arrow', 'paris', 0.9], [['nước Pháp', 'France', 0], 'paint', 'fr', 'oc', [5.6, 49.8], 3.0], [['nước Pháp', 'France', 0.5], 'look', { at: [2.6, 47.4], h: 13, tilt: 0.38, yaw: 0.02 }], [['nước Pháp', 'France', 0.9], 'arrow', 'lyon', 1.1], [['nước Pháp', 'France', 0.9], 'arrow', 'bordeaux', 1.3], [['nước Pháp', 'France', 1.5], 'paint', 'vi', 'ax', [3.5, 47], 1.6], [['nước Pháp', 'France', 1.7], 'note', 'fall'],
  ] },
  { s: 4, tail: 0.6, on: [
    [-0.7, 'look', { at: [-0.9, 52.3], h: 11.5, tilt: 0.42, yaw: -0.06 }], [0, 'clear', ['holland', 'belgium', 'ardennes', 'paris'], ['west']], [0.1, 'arrow', 'london', 1.4], [0.5, 'arrow', 'coventry', 1.8], [0.5, 'note', 'air'], [['nước Anh', 'Britain', -0.2], 'paint', 'gb', 'al', [-0.4, 51.4], 2.2], [0, 'paint', ['it', 'al'], 'ax', [10, 46], 2],
  ] },
  { s: 5, tail: 0.9, on: [
    [-0.9, 'look', { at: [19.5, 41.9], h: 14.5, tilt: 0.42, yaw: 0.05, slow: 1.2 }], [0, 'clear', ['lyon', 'bordeaux', 'london', 'coventry'], ['fall', 'air']], [-0.2, 'paint', SOUTH, 'ax', [20, 48], 2], [['Nam Tư', 'Yugoslavia', -0.6], 'arrow', 'belgrade', 1.5], [['Nam Tư', 'Yugoslavia', -0.3], 'arrow', 'skopje', 1.1], [['Nam Tư', 'Yugoslavia', -0.4], 'paint', 'yu', 'oc', [16, 46.6], 1.8], [['Nam Tư', 'Yugoslavia', -0.3], 'note', 'balkans'], [['Hy Lạp', 'Greece', -0.6], 'arrow', 'athens', 1.5], [['Hy Lạp', 'Greece', -0.3], 'paint', 'gr', 'oc', [23, 41.4], 1.8],
    [['rồi tung', 'then threw', -0.1], 'look', { at: [26.5, 53.3], h: 20, tilt: 0.45, yaw: -0.05 }], [['rồi tung', 'then threw', 0.5], 'clear', ['belgrade', 'skopje', 'athens'], ['balkans']], [['rồi tung', 'then threw', 0.6], 'arrow', 'leningrad', 3.6], [['rồi tung', 'then threw', 0.6], 'arrow', 'ukraine', 4.4], [['rồi tung', 'then threw', 0.6], 'arrow', 'moscow', 4.8], [['rồi tung', 'then threw', 0.8], 'note', 'barbarossa'], [['rồi tung', 'then threw', 0.7], 'clock', 'west', 3, 4.6], [['Liên Xô', 'Soviet Union', -0.4], 'look', { ride: 'moscow', h: 18.5, tilt: 0.52, yaw: -0.05, off: [-2.2, -2.3] }],
  ] },
  { s: 6, tail: 1.3, on: [
    [-0.8, 'look', { at: [38.4, 50.7], h: 14.8, tilt: 0.48, yaw: -0.06 }], [-0.4, 'clear', ['leningrad', 'ukraine'], []], [-0.2, 'arrow', 'stalingrad', 2.2], [0, 'arrow', 'caucasus', 1.8], [-0.2, 'clock', 'west', 4, 2.2], [0, 'paint', 'vi', 'oc', [3.5, 47], 1], [1.0, 'note', 'volga'],
    [['Hồng quân', 'Red Army', -0.3], 'clear', ['stalingrad', 'caucasus', 'moscow'], ['barbarossa']], [['Hồng quân', 'Red Army', 0], 'arrow', 'redvolga', 5.2], [['Hồng quân', 'Red Army', 0.3], 'arrow', 'redkiev', 4.8], [['Hồng quân', 'Red Army', 0.9], 'clear', [], ['volga']], [['Hồng quân', 'Red Army', 0.9], 'arrow', 'redsmolensk', 3], [['Hồng quân', 'Red Army', 1.2], 'arrow', 'rednarva', 3], [['Hồng quân', 'Red Army', 0.1], 'clock', 'east', 3, 5.2], [['Hồng quân', 'Red Army', 0.3], 'look', { ride: 'redvolga', h: 17, tilt: 0.52, yaw: 0.05, off: [-3.2, 1.6] }], [['về phía tây', 'steadily west', 0.4], 'look', { at: [30.5, 52.9], h: 21, tilt: 0.42, yaw: 0.05 }], [['về phía tây', 'steadily west', 0.9], 'note', 'back'],
  ] },
  { s: 7, tail: 0.5, on: [
    [-0.9, 'look', { at: [11, 50.5], h: 34, tilt: 0.2, slow: 1.3 }], [-0.6, 'paint', 'it', 'al', [14.6, 37], 1.6, 6.1], [-0.8, 'arrow', 'sicily', 1.0], [-0.1, 'arrow', 'rome', 1.1], [0.2, 'note', 'italy'], [['mặt trận', 'front', 0.3], 'look', { at: [-7.5, 53.5], h: 18.5, tilt: 0.36, yaw: -0.04, slow: 1.1 }], [1.6, 'clear', ['redvolga', 'redkiev', 'redsmolensk', 'rednarva'], []],
    [['Mỹ', 'American', -0.8], 'arrow', 'america', 2.4], [['Mỹ', 'American', 0], 'note', 'usa'], [['Canada', 'Canadian', -0.7], 'arrow', 'canada', 2.2], [['Canada', 'Canadian', 0], 'note', 'canada'], [['tập trung', 'gathered', 0], 'troops'], [['chuẩn bị', 'preparing', 0], 'look', { at: [-0.9, 51.0], h: 9.2, tilt: 0.45, yaw: 0.04 }], [['chuẩn bị', 'preparing', 0.3], 'clear', ['sicily', 'rome'], ['italy', 'back']],
  ] },
  { s: 8, lead: 0.7, tail: 1.4, on: [
    [-0.8, 'look', { at: [1.2, 52.9], h: 17, tilt: 0.36, yaw: 0.05 }], [-0.6, 'wall', 3.4], [0, 'note', 'wall'], [-0.2, 'clear', ['america', 'canada'], ['usa', 'canada']], [['Chỉ không', 'They did', -1.0], 'arrow', 'norway', 1.1], [['Chỉ không', 'They did', -0.3], 'ask', 'norway'], [['Chỉ không', 'They did', 0.3], 'look', { at: [-0.6, 50.2], h: 8.8, tilt: 0.45, yaw: 0.02, slow: 1.1 }], [['Chỉ không', 'They did', 0.3], 'arrow', 'calais', 0.9], [['Chỉ không', 'They did', 0.8], 'ask', 'calais'], [['Chỉ không', 'They did', 0.7], 'arrow', 'brittany', 0.9], [['Chỉ không', 'They did', 1.2], 'ask', 'brittany'], [['ở đâu', 'where', 0], 'arrow', 'normandy', 0.9], [['ở đâu', 'where', 0.5], 'ask', 'normandy'],
  ] },
  // nobody speaks: the camera goes down to the one beach, and the map gives way to the sea
  { d: 3.4, on: [[0, 'look', { at: [-0.62, 49.34], h: 2.5, tilt: 0.6, yaw: -0.05, slow: 1.3 }], [0.1, 'clear', ['norway', 'calais', 'brittany'], ['wall', 'norway', 'calais', 'brittany']], [0.7, 'clear', ['normandy'], ['normandy', 'troops']], [0.9, 'show', 'normandy'], [2.2, 'hush']] },
];

/** How long it takes to say a piece of a line, in letters: the voice rests at commas and full stops, and a year is written short but spoken long. */
const weight = (s, l) => { let n = 0; for (const c of s) n += /\d/.test(c) ? (l === 'vi' ? 7 : 4.5) : c === ',' ? 4 : c === '.' ? 9 : 1; return n; };
/** When in the line (0 to 1) the given words begin, or null if they are not in it. */
export function when(line, words, l) { const i = line.indexOf(words); return i < 0 ? null : weight(line.slice(0, i), l) / weight(line.replace(/\.$/, ''), l); }
/** Seconds from the beginning of the speech. */
const due = (w, line, secs, l) => (Array.isArray(w) ? when(line, w[l === 'vi' ? 0 : 1], l) * secs + (w[2] || 0) : w);

/** Plays the film on the map (view/atlas.js). onEnd is called once, when it is over or skipped. */
export class MapFilm {
  constructor(game, atlas, onEnd) { this.g = game; this.a = atlas; this.onEnd = onEnd; this.i = -1; this.say = game.ui.story(() => this.stop()); atlas.reset(); game.sound.music('map'); this._next(); }
  _next() {
    this.i++; this.t = 0; this.waited = 0; const s = this.shot = SHOTS[this.i]; if (!s) return this.stop(); const line = s.s === undefined ? '' : pick(STORY.map[s.s]); this.lead = s.lead ?? 0.75; this.lang = lang(); this.due = !!line; this.say(line); this.secs = line ? weight(line, this.lang) / 15 : 0; this._plan(line);
  }
  /** Puts everything that happens in this shot in order. */
  _plan(line) { const s = this.shot; this.d = s.d ?? this.lead + this.secs + (s.tail ?? 0.5); this.todo = s.on.map(([w, ...a]) => [s.d ? w : Math.max(0, this.lead + due(w, line, this.secs, this.lang)), a]).sort((a, b) => a[0] - b[0]); }
  /** The narrator begins. If the browser has only just allowed sound, or his recordings are still on their way, the map waits for him a moment; then it goes on without him. */
  _read(dt) { const n = this.g.sound, i = this.shot.s; if (n.canTell(this.lang, 'map', i)) { this.due = false; this.secs = n.length(this.lang, 'map', i); this._plan(pick(STORY.map[i])); n.tell(this.lang, 'map', i, this.lead); } else if ((this.waited += dt) > 2.5) this.due = false; }
  step(dt) {
    if (this.done) return; if (this.due) this._read(dt); if (!this.due) { this.t += dt; while (this.todo.length && this.todo[0][0] <= this.t) this._do(this.todo.shift()[1]); if (this.t >= this.d) this._next(); } if (!this.done) this.a.step(dt);
  }
  _do([what, ...v]) { const a = this.a; if (what === 'hush') this.g.sound.music(null, 0.9); else if (what === 'arrow') { const d = ARROWS[v[0]]; a.arrow(...v); if (!d.air && d.of !== 'al') this.g.sound.rumble?.(4 + d.w * 5); } else a[what](...v); }
  draw() { this.a.render(this.g.stage); }
  stop() { if (this.done) return; this.done = true; const cut = this.i < SHOTS.length; this.g.sound.quiet(); this.g.sound.music(null, cut ? 0.3 : 0.9); this.a.leave(cut ? 0.7 : 1.9); this.onEnd(); }
}

import type { Lang, CustomComponent } from './types';

export type Kind =
  | 'compressor' | 'condenser' | 'oilCooler' | 'fan' | 'evaporator' | 'heater' | 'drain' | 'superheat' | 'pressure'
  | 'defrost' | 'roomSensor' | 'lighting' | 'door' | 'controller' | 'power' | 'control' | 'protection' | 'pco'
  | 'hydraulic' | 'dockDoor' | 'exv' | 'evd' | 'sliding' | 'socket' | 'floodlight' | 'pump' | 'water' | 'other';

export type Equipment = { code: string; room: number; kind: Kind | 'roomGear' | 'panel' | 'dock' | 'cabinet' | 'area'; n: number };
export type Component = { code: string; equipment: string; room: number; kind: Kind; n: number; name?: string };

export const ROOMS = [1, 2, 3, 4, 5];
/** Places outside the cold rooms. Their numbers follow the rooms; 0 is the general panel and docks. */
export const AREAS = [6, 7, 8, 9, 10];
export const PLACES = [...ROOMS, ...AREAS, 0];
export const areaNames: Record<number, [string, string]> = {
  6: ['الإدارة', 'Administration'], 7: ['الكولوار', 'Couloir'], 8: ['داخل المستودع', "Intérieur de l'entrepôt"],
  9: ['الخارج', 'Extérieur'], 10: ['الماء والمضخات', 'Eau et pompes'],
};
export const equipment: Equipment[] = [];
export const components: Component[] = [];

function add(e: Equipment, parts: [string, Kind, number?][]) {
  equipment.push(e);
  for (const [code, kind, n = 0] of parts) components.push({ code, equipment: e.code, room: e.room, kind, n });
}
const seq = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

for (const room of ROOMS) {
  const ch = `CH${room}`;
  for (const n of seq(2)) {
    add({ code: `${ch}-CP${n}`, room, kind: 'compressor', n }, [[`${ch}-CP${n}`, 'compressor', n]]);
    add({ code: `${ch}-CD${n}`, room, kind: 'condenser', n }, [
      [`${ch}-CD${n}`, 'condenser', n],
      ...seq(6).map((f): [string, Kind, number] => [`${ch}-CD${n}-F${f}`, 'fan', f]),
    ]);
    add({ code: `${ch}-OC${n}`, room, kind: 'oilCooler', n }, [
      [`${ch}-OC${n}`, 'oilCooler', n],
      [`${ch}-OC${n}-F1`, 'fan', 1],
    ]);
  }
  for (const n of seq(4)) {
    const c = `${ch}-EV${n}`;
    add({ code: c, room, kind: 'evaporator', n }, [
      [c, 'evaporator', n],
      ...seq(4).map((f): [string, Kind, number] => [`${c}-F${f}`, 'fan', f]),
      [`${c}-EXV`, 'exv'], [`${c}-HT`, 'heater'], [`${c}-DH`, 'drain'], [`${c}-SH`, 'superheat'], [`${c}-PS`, 'pressure'],
    ]);
  }
  // One control cabinet per compressor: Carel pCO and EVD driver for its two evaporators.
  for (const n of seq(2)) {
    const c = `${ch}-AR${n}`;
    add({ code: c, room, kind: 'cabinet', n }, [
      [`${c}-PCO`, 'pco'], [`${c}-EVD`, 'evd'], [`${c}-PWR`, 'power'], [`${c}-CTL`, 'control'], [`${c}-PRT`, 'protection'],
    ]);
  }
  add({ code: `${ch}-RM`, room, kind: 'roomGear', n: room }, [
    ...seq(3).map((s): [string, Kind, number] => [`${ch}-DF${s}`, 'defrost', s]),
    [`${ch}-TS`, 'roomSensor'], [`${ch}-LT`, 'lighting'], [`${ch}-DR`, 'door'], [`${ch}-UC`, 'controller'],
  ]);
}
add({ code: 'PNL', room: 0, kind: 'panel', n: 0 }, [
  ['PNL-PWR', 'power'], ['PNL-CTL', 'control'], ['PNL-PRT', 'protection'], ['PNL-PCO', 'pco'],
]);
add({ code: 'DOCK', room: 0, kind: 'dock', n: 0 }, [['DOCK-HYD', 'hydraulic'], ['DOCK-DR', 'dockDoor']]);

const area = (code: string, room: number, parts: [string, Kind, number?][]) => add({ code, room, kind: 'area', n: 0 }, parts);
area('ADM', 6, [['ADM-LT', 'lighting'], ['ADM-SK', 'socket'], ['ADM-DR', 'door']]);
area('COR', 7, [['COR-LT', 'lighting'], ['COR-SD', 'sliding']]);
area('WH', 8, [['WH-LT', 'lighting'], ['WH-SD', 'sliding']]);
area('EXT', 9, [['EXT-FL', 'floodlight']]);
area('WAT', 10, [['WAT-P1', 'pump', 1], ['WAT-P2', 'pump', 2], ['WAT-MON', 'water']]);

export function allComponents(custom: CustomComponent[]): Component[] {
  return components.concat(
    custom.map((c) => ({
      code: c.code, equipment: c.equipment, name: c.name, kind: 'other' as Kind, n: 0,
      room: equipment.find((e) => e.code === c.equipment)?.room ?? 0,
    })),
  );
}

type Pair = [string, string]; // [Arabic, French]
export const kindNames: Record<Equipment['kind'], Pair> = {
  compressor: ['ضاغط حلزوني', 'Compresseur à vis'], condenser: ['مكثف', 'Condenseur'],
  oilCooler: ['مبرد الزيت', "Refroidisseur d'huile"], fan: ['مروحة', 'Ventilateur'], evaporator: ['مبخر', 'Évaporateur'],
  heater: ['سخانات إذابة الصقيع', 'Résistances de dégivrage'], drain: ['سخان أنبوب التصريف 220V', "Résistance d'écoulement 220V"],
  superheat: ['حساس التحميص', 'Capteur de surchauffe'], pressure: ['حساس الضغط', 'Capteur de pression'],
  defrost: ['حساس نهاية الإذابة', 'Sonde fin de dégivrage'], roomSensor: ['حساس حرارة الغرفة', "Sonde d'ambiance"],
  lighting: ['الإنارة', 'Éclairage'], door: ['الأبواب', 'Portes'], controller: ['Carel UltraCella', 'Carel UltraCella'],
  power: ['دارة القدرة', 'Puissance'], control: ['دارة التحكم', 'Commande'], protection: ['الحماية', 'Protection'],
  pco: ['متحكم Carel pCO', 'Automate Carel pCO'], hydraulic: ['الرصيف الهيدروليكي', 'Quai hydraulique'],
  dockDoor: ['باب الرصيف', 'Porte de quai'], other: ['أخرى', 'Autre'], roomGear: ['تجهيزات الغرفة', 'Équipements de chambre'],
  panel: ['اللوحة الكهربائية الرئيسية', 'Armoire principale'],
  exv: ['صمام التمدد الإلكتروني', 'Détendeur électronique'], evd: ['Carel EVD', 'Carel EVD'], sliding: ['باب منزلق', 'Porte coulissante'],
  socket: ['المآخذ الكهربائية', 'Prises électriques'], floodlight: ['كشافات الإضاءة الخارجية', 'Projecteurs extérieurs'],
  pump: ['مضخة الماء', "Pompe à eau"], water: ['مراقبة الماء', "Surveillance de l'eau"], cabinet: ['لوحة التحكم (أرموار)', 'Armoire de commande'],
  area: ['تجهيزات المكان', 'Équipements de la zone'], dock: ['أرصفة الشحن', 'Quais de chargement'],
};

export const taskTypes: [string, string, string][] = [
  ['electric', 'إصلاح كهربائي', 'Dépannage électrique'], ['cold', 'إصلاح تبريد', 'Dépannage frigorifique'],
  ['mech', 'إصلاح ميكانيكي', 'Réparation mécanique'], ['preventive', 'صيانة وقائية', 'Maintenance préventive'],
  ['inspect', 'فحص دوري', 'Inspection'], ['measure', 'قياسات (تيار/عزل)', 'Mesures (courant/isolement)'],
  ['clean', 'تنظيف المكثفات والمبخرات', 'Nettoyage des échangeurs'], ['tighten', 'شد الوصلات الكهربائية', 'Serrage des connexions'],
  ['grease', 'تشحيم', 'Graissage'], ['oil', 'تغيير زيت الضاغط', "Vidange d'huile compresseur"],
  ['leak', 'كشف تسرب الغاز', 'Recherche de fuite'], ['charge', 'شحن غاز التبريد', 'Charge en fluide'],
  ['replace', 'تغيير قطعة', 'Remplacement de pièce'], ['settings', 'ضبط وبرمجة المتحكم', 'Paramétrage régulateur'],
  ['calibrate', 'معايرة الحساسات', 'Étalonnage des sondes'], ['ice', 'إزالة الجليد المتراكم', 'Déblocage de givre'],
  ['install', 'تركيب جديد', 'Nouvelle installation'], ['wiring', 'إصلاح الأسلاك', 'Réfection de câblage'],
  ['sliding', 'إصلاح الأبواب المنزلقة', 'Portes coulissantes'], ['door', 'إصلاح الأبواب', 'Réparation de portes'],
  ['pump', 'إصلاح مضخة الماء', 'Réparation de pompe à eau'], ['pumpNew', 'تغيير مضخة الماء', 'Remplacement de pompe'],
  ['water', 'مراقبة الماء', "Surveillance de l'eau"], ['flood', 'إصلاح الكشافات الخارجية', 'Projecteurs extérieurs'],
  ['lamps', 'إصلاح المصابيح الداخلية', 'Éclairage intérieur'], ['fanNew', 'تغيير المراوح', 'Remplacement de ventilateurs'],
  ['other', 'أشغال أخرى', 'Autres travaux'],
];

const motor: Pair[] = [
  ['المحرك محروق', 'Moteur grillé'], ['فصل الحماية الحرارية', 'Déclenchement thermique'], ['ضجيج أو اهتزاز', 'Bruit / vibration'],
  ['تلف الرولمان', 'Roulements usés'], ['خلل في الكونتاكتور', 'Contacteur défectueux'], ['تسرب التيار للأرض', "Défaut d'isolement"],
];
const sensor: Pair[] = [
  ['قراءة خاطئة', 'Mesure erronée'], ['سلك مقطوع', 'Câble coupé'], ['دارة قصيرة', 'Court-circuit'], ['رطوبة في الوصلة', 'Humidité au raccord'],
];
const heat: Pair[] = [
  ['سخان مقطوع', 'Résistance coupée'], ['تسرب التيار للأرض', "Défaut d'isolement"], ['فصل القاطع', 'Disjonction'], ['وصلة محترقة', 'Connexion brûlée'],
];
export const faults: Record<Kind, Pair[]> = {
  compressor: [
    ['لا يشتغل', 'Ne démarre pas'], ['ضغط عال HP', 'Haute pression (HP)'], ['ضغط منخفض BP', 'Basse pression (BP)'],
    ['فصل الحماية الحرارية للمحرك', 'Protection thermique moteur'], ['مستوى الزيت ناقص', "Manque d'huile"],
    ['خلل كونتاكتور ستار/مثلث', 'Contacteur étoile-triangle'], ['خلل صمام تنظيم القدرة', 'Vanne de réduction de puissance'],
    ['خلل ترتيب أو غياب فاز', 'Défaut de phase'],
  ],
  condenser: [['اتساخ المكثف', 'Condenseur encrassé'], ['ضغط تكاثف مرتفع', 'Pression de condensation élevée'], ['تسرب غاز', 'Fuite de fluide']],
  oilCooler: [['حرارة الزيت مرتفعة', "Température d'huile élevée"], ['تسرب زيت', "Fuite d'huile"], ['اتساخ المبرد', 'Refroidisseur encrassé']],
  fan: [...motor, ['ريشة مكسورة', 'Hélice cassée'], ['خلل المكثف الكهربائي', 'Condensateur défectueux']],
  evaporator: [['تراكم الجليد', 'Prise en glace'], ['لا يبرد جيدا', 'Manque de froid'], ['تسرب غاز', 'Fuite de fluide'], ['انسداد التصريف', 'Écoulement bouché']],
  heater: heat, drain: [...heat, ['تجمد أنبوب التصريف', 'Écoulement gelé']],
  superheat: sensor, pressure: sensor, defrost: sensor, roomSensor: sensor,
  lighting: [['مصباح تالف', 'Lampe grillée'], ['رطوبة داخل المصباح', 'Humidité dans le luminaire'], ['فصل القاطع', 'Disjonction']],
  door: [['الباب لا يغلق', 'Porte ne ferme pas'], ['جوان تالف', 'Joint abîmé'], ['سخان إطار الباب', 'Cordon chauffant'], ['خلل المحرك', 'Moteur de porte']],
  controller: [['إنذار على الشاشة', 'Alarme affichée'], ['الشاشة لا تشتغل', 'Écran éteint'], ['ضبط غير صحيح', 'Mauvais paramétrage']],
  power: [['فصل القاطع', 'Disjonction'], ['ارتفاع حرارة وصلة', 'Échauffement de connexion'], ['خلل الجهد أو الفاز', 'Défaut tension / phase']],
  control: [['خلل في المرحل', 'Relais défectueux'], ['خلل دارة الأمان', 'Chaîne de sécurité ouverte'], ['تلف التغذية 24V', 'Alimentation 24V']],
  protection: [['فصل متكرر', 'Déclenchements répétés'], ['قاطع تالف', 'Disjoncteur défectueux'], ['فصل التفاضلي', 'Différentiel déclenché']],
  pco: [['إنذار pCO', 'Alarme pCO'], ['خلل مدخل أو مخرج', 'Entrée / sortie défectueuse'], ['خلل الاتصال', 'Défaut de communication']],
  hydraulic: [['تسرب الزيت', "Fuite d'huile"], ['المضخة لا تشتغل', 'Pompe ne démarre pas'], ['الرصيف لا يصعد', 'Quai ne monte pas'], ['خلل الأزرار', 'Boutons défectueux']],
  dockDoor: [['الباب عالق', 'Porte bloquée'], ['خلل المحرك', 'Moteur défectueux'], ['خلل حدود الشوط', 'Fin de course']],
  exv: [['الصمام لا يفتح', "Détendeur bloqué"], ['تحميص مرتفع', 'Surchauffe élevée'], ['رجوع السائل', 'Retour de liquide'], ['خلل الملف', 'Bobine défectueuse']],
  evd: [['إنذار EVD', 'Alarme EVD'], ['خلل الاتصال', 'Défaut de communication'], ['خلل الحساس', 'Défaut de sonde']],
  sliding: [['الباب لا يفتح أو لا يغلق', "Porte n'ouvre / ne ferme pas"], ['خلل المحرك', 'Moteur défectueux'], ['خلل السكة أو العجلات', 'Rail ou galets'], ['خلل الحساس', 'Cellule défectueuse']],
  socket: [['المأخذ لا يشتغل', 'Prise hors service'], ['مأخذ محترق', 'Prise brûlée'], ['فصل القاطع', 'Disjonction']],
  floodlight: [['الكشاف لا يضيء', 'Projecteur éteint'], ['دخول الماء', "Infiltration d'eau"], ['خلل الخلية الضوئية', 'Cellule crépusculaire'], ['فصل القاطع', 'Disjonction']],
  pump: [['المضخة لا تشتغل', 'Pompe ne démarre pas'], ['لا تضخ الماء', 'Pas de débit'], ['تسرب الماء', "Fuite d'eau"], ['المحرك محروق', 'Moteur grillé'], ['ضجيج', 'Bruit']],
  water: [['تسرب الماء', "Fuite d'eau"], ['خلل العوامة', 'Flotteur défectueux'], ['ضغط ضعيف', 'Faible pression']],
  other: [['لا يشتغل', 'Ne fonctionne pas'], ['ضجيج', 'Bruit anormal']],
};
export const pick = (pair: Pair, lang: Lang) => pair[lang === 'ar' ? 0 : 1];

export function equipmentLabel(e: Equipment, lang: Lang) {
  const number = e.n && e.kind !== 'roomGear' ? ` ${e.n}` : '';
  const compressor = e.kind === 'evaporator' ? ` (${pick(kindNames.compressor, lang)} \u2066${Math.ceil(e.n / 2)}\u2069)` : '';
  return `\u2066${e.code}\u2069 · ${pick(kindNames[e.kind], lang)}${number}${compressor}`;
}

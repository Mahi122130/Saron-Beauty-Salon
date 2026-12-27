/**
 * All mock business data. Every item is listed in LAUNCH_CHECKLIST.md and must be confirmed by the
 * salon owner. After the first seed, change values in the database or the admin, not here.
 */

type Texts<T> = { en: T; am: T; om: T };
type ServiceText = { name: string; description: string };

export const settings = {
  phone: "+251900000000",
  whatsapp: "+251900000000",
  depositsEnabled: false,
  depositPercent: 20,
  slotStepMin: 15,
  minNoticeMin: 2 * 60,
  maxAdvanceDays: 60,
  changeCutoffMin: 4 * 60,
  refundBeforeCutoff: true,
  refundAfterCutoff: false,
  refundNoShow: false,
};

export const settingsTexts: Texts<{ address: string; aboutText: string }> = {
  en: {
    address: "Legetafo, around Abakirose, Ethiopia",
    aboutText:
      "Saron Hair Salon is in Legetafo, around Abakirose. We offer haircuts, braids, colouring, treatments and bridal styling by appointment.",
  },
  am: {
    address: "ለገጣፎ፣ አባኪሮስ አካባቢ፣ ኢትዮጵያ",
    aboutText:
      "ሳሮን የፀጉር ሳሎን በለገጣፎ አባኪሮስ አካባቢ ይገኛል። የፀጉር ቁረጥ፣ ሹሩባ፣ ቀለም፣ እንክብካቤ እና የሙሽራ ፀጉር ሥራ በቀጠሮ እንሰጣለን።",
  },
  om: {
    address: "Laga Xaafoo, naannoo Abbaa Kiiroos, Itoophiyaa",
    aboutText:
      "Saalooniin Rifeensaa Saaroon Laga Xaafoo, naannoo Abbaa Kiiroos jira. Rifeensa muruu, shurrubbaa, halluu, kunuunsa fi miidhagina misirroo beellamaan kennina.",
  },
};

const at = (hour: number, minute = 0) => hour * 60 + minute;

/** 0 is Sunday. A missing day means closed. */
export const businessHours = [
  { weekday: 0, openMin: at(10), closeMin: at(17) },
  ...[1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, openMin: at(8, 30), closeMin: at(19, 30) })),
];

export const services: { slug: string; priceEtb: number; durationMin: number; texts: Texts<ServiceText> }[] = [
  {
    slug: "wash-and-blow-dry",
    priceEtb: 500,
    durationMin: 45,
    texts: {
      en: { name: "Wash and blow-dry", description: "A wash and a smooth blow-dry finish." },
      am: { name: "ማጠብ እና ማድረቅ", description: "ፀጉር ማጠብ እና በማድረቂያ ማስተካከል።" },
      om: { name: "Dhiquu fi gogsuu", description: "Rifeensa dhiquu fi gogsituudhaan miidhagsuu." },
    },
  },
  {
    slug: "haircut-and-styling",
    priceEtb: 600,
    durationMin: 60,
    texts: {
      en: { name: "Haircut and styling", description: "A cut shaped to suit you, styled to finish." },
      am: { name: "ፀጉር ቁረጥ እና ማስዋብ", description: "ለእርስዎ የሚስማማ የፀጉር ቁረጥ እና ማስዋብ።" },
      om: { name: "Rifeensa muruu fi miidhagsuu", description: "Rifeensa akka isiniif tolutti muruu fi miidhagsuu." },
    },
  },
  {
    slug: "braids",
    priceEtb: 1500,
    durationMin: 180,
    texts: {
      en: { name: "Braids", description: "Braided styles. Tell us the look you want when you book." },
      am: { name: "ሹሩባ", description: "የተለያዩ የሹሩባ ዓይነቶች። ሲይዙ የሚፈልጉትን ይንገሩን።" },
      om: { name: "Shurrubbaa", description: "Akaakuu shurrubbaa. Yeroo beellama qabattan kan barbaaddan nutti himaa." },
    },
  },
  {
    slug: "hair-colouring",
    priceEtb: 2500,
    durationMin: 120,
    texts: {
      en: { name: "Hair colouring", description: "Full or partial colour, agreed with you before we start." },
      am: { name: "ፀጉር ማቅለም", description: "ሙሉ ወይም ከፊል ቀለም፤ ከመጀመራችን በፊት ከእርስዎ ጋር እንስማማለን።" },
      om: { name: "Rifeensa halluu dibuu", description: "Halluu guutuu yookaan gartokkee; osoo hin jalqabin isin waliin mari'anna." },
    },
  },
  {
    slug: "hair-treatment",
    priceEtb: 1200,
    durationMin: 60,
    texts: {
      en: { name: "Hair treatment", description: "A conditioning treatment for dry or tired hair." },
      am: { name: "የፀጉር እንክብካቤ", description: "ለደረቀ ወይም ለተጎዳ ፀጉር የሚደረግ እንክብካቤ።" },
      om: { name: "Kunuunsa rifeensaa", description: "Kunuunsa rifeensa gogeef yookaan miidhameef kennamu." },
    },
  },
  {
    slug: "bridal-styling",
    priceEtb: 6000,
    durationMin: 180,
    texts: {
      en: { name: "Bridal styling", description: "Hair styling for your wedding day." },
      am: { name: "የሙሽራ ፀጉር ሥራ", description: "ለሠርግ ቀንዎ የሚሆን የፀጉር ሥራ።" },
      om: { name: "Miidhagina misirroo", description: "Guyyaa cidha keessaniif rifeensa miidhagsuu." },
    },
  },
];

/** Home marks a stylist as a sample for as long as the profile still has this text. */
export const sampleBio: Texts<string> = {
  en: "Sample profile. The salon will add details before launch.",
  am: "የናሙና መግለጫ። ሳሎኑ ከመክፈቱ በፊት ዝርዝሩን ይጨምራል።",
  om: "Ibsa fakkeenyaa. Saaloonichi osoo hin eegalin bal'ina isaa ni dabala.",
};

export const stylists: { slug: string; names: Texts<string>; bio: Texts<string>; services: string[] }[] = [
  {
    slug: "hanna",
    names: { en: "Hanna", am: "ሐና", om: "Haannaa" },
    bio: sampleBio,
    services: ["wash-and-blow-dry", "haircut-and-styling", "hair-colouring", "hair-treatment"],
  },
  {
    slug: "meron",
    names: { en: "Meron", am: "ሜሮን", om: "Meeroon" },
    bio: sampleBio,
    services: ["wash-and-blow-dry", "braids", "hair-treatment", "bridal-styling"],
  },
  {
    slug: "chaltu",
    names: { en: "Chaltu", am: "ጫልቱ", om: "Caaltuu" },
    bio: sampleBio,
    services: ["wash-and-blow-dry", "haircut-and-styling", "braids", "bridal-styling"],
  },
];

/** Sample sign-ins for development, tests and the demo site. Never created on the live site. */
export const sampleUsers = [
  { email: "admin@example.com", name: "Sample Admin", role: "ADMIN" },
  { email: "hanna@example.com", name: "Hanna", role: "STYLIST", stylistSlug: "hanna" },
  { email: "client@example.com", name: "Sample Client", role: "CLIENT" },
] as const;

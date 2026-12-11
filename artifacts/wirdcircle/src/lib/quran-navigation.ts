export const JUZ_NAMES = [
  "Alif Lam Meem",
  "Sayaqool",
  "Tilkal Rusul",
  "Lan Tana Loo",
  "Wal Mohsanat",
  "La Yuhibbullah",
  "Wa Iza Samiu",
  "Wa Lau Annana",
  "Qalal Malao",
  "Wa A'lamu",
  "Yatazeroon",
  "Wa Ma Min Dabbah",
  "Wa Ma Ubarriu",
  "Rubama",
  "Subhanallazi",
  "Qal Alam",
  "Iqtaraba",
  "Qad Aflaha",
  "Wa Qalallazina",
  "Amman Khalaq",
  "Utlu Ma Oohi",
  "Wa Man Yaqnut",
  "Wa Mali",
  "Faman Azlam",
  "Ilayhi Yuraddu",
  "Ha Meem",
  "Qala Fama Khatbukum",
  "Qad Sami Allah",
  "Tabarakallazi",
  "Amma",
];

export function normalizeQuranSearch(value: string) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}|ـ/gu, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function matchesQuranName(query: string, values: string[]) {
  const collapsed = query.replaceAll(" ", "");
  return values.some((value) =>
    normalizeQuranSearch(value).replaceAll(" ", "").includes(collapsed),
  );
}

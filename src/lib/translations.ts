export type Language = "en" | "am";

export const translations: Record<string, { en: string; am: string }> = {
  "home.title": { en: "DigiMenu", am: "ዲጂሜኑ" },
  "home.subtitle": { en: "Digital menu for your restaurant", am: "ለሬስቶራንትዎ ዲጂታል ሜኑ" },
  "home.admin": { en: "Admin Panel", am: "የአስተዳደር ፓነል" },

  "menu.search": { en: "Search menu...", am: "ሜኑ ውስጥ ይፈልጉ..." },
  "menu.featured": { en: "Featured", am: "የተመረጡ" },
  "menu.noItems": { en: "No items found", am: "ምንም እቃ አልተገኘም" },
  "menu.tryDifferent": { en: "Try a different search term", am: "በሌላ ቃል ይፈልጉ" },
  "menu.preparing": { en: "Menu is being prepared...", am: "ሜኑ በዝግጅት ላይ ነው..." },
  "menu.notFound": { en: "Menu Not Found", am: "ሜኑ አልተገኘም" },
  "menu.notFoundDesc": { en: "This restaurant does not exist or has no menu yet. Please check the link or try again later.", am: "ይህ ሬስቶራንት የለም ወይም ገና ሜኑ የለውም። እባክዎ ሊንኩን ያረጋግጡ ወይም በኋላ ይሞክሩ።" },
  "menu.tapToOrder": { en: "Tap to order", am: "ለማዘዝ ይንኩ" },
  "menu.poweredBy": { en: "Powered by", am: "የተጎላበተው በ" },

  "points.label": { en: "points", am: "ነጥቦች" },
  "points.spinToWin": { en: "Spin to win!", am: "ዙር ዙረው ያሸንፉ!" },
  "points.earnPoints": { en: "Earn points by visiting daily", am: "በየቀኑ በመጎብኘት ነጥቦችን ያግኙ" },

  "spin.title": { en: "Lucky Spin", am: "እድለኛ ዙር" },
  "spin.subtitle": { en: "Spend 1 point for a chance to win!", am: "ለማሸነፍ እድል 1 ነጥብ ይክፈሉ!" },
  "spin.spin": { en: "SPIN (1 point)", am: "ዙር (1 ነጥብ)" },
  "spin.spinning": { en: "Spinning...", am: "እየዞረ ነው..." },
  "spin.back": { en: "Back", am: "ተመለስ" },
  "spin.noPoints": { en: "Visit the menu daily to earn more points!", am: "ተጨማሪ ነጥቦችን ለማግኘት በየቀኑ ሜኑውን ይጎብኙ!" },
  "spin.tryAgain": { en: "Try again tomorrow for more points!", am: "ለተጨማሪ ነጥቦች ነገ ይሞክሩ!" },
  "spin.loading": { en: "Loading...", am: "በመጫን ላይ..." },

  "spin.segment.tryAgain": { en: "Try Again", am: "ደግሞ ሞክር" },
  "spin.wonItem": { en: "You won {item}!", am: "{item} አሸንፈዋል!" },
  "spin.wonTryAgain": { en: "Try Again! Spin once more!", am: "ደግሞ ሞክር! እንደገና ዙር!" },

  "loading.skeleton": { en: "Loading...", am: "በመጫን ላይ..." },
};

export function t(key: string, lang: Language): string {
  return translations[key]?.[lang] ?? translations[key]?.en ?? key;
}

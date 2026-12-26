const PHRASES = {
  en: {
    greet: "Hello",
    counter: "We can confirm this load at",
    askAdr: "Please confirm ADR driver certificate, vehicle kit and insurance class.",
    accept: "Offer accepted. We will issue the order and CMR instructions.",
    decline: "Thank you, we will pass on this offer.",
  },
  pl: {
    greet: "Dzień dobry",
    counter: "Możemy potwierdzić ten ładunek za",
    askAdr: "Prosimy o potwierdzenie certyfikatu ADR kierowcy, wyposażenia pojazdu i klasy ubezpieczenia.",
    accept: "Oferta przyjęta. Wystawimy zlecenie i instrukcje CMR.",
    decline: "Dziękujemy, tym razem rezygnujemy z oferty.",
  },
  de: {
    greet: "Guten Tag",
    counter: "Wir können diese Ladung bestätigen zu",
    askAdr: "Bitte bestätigen Sie ADR-Schein, Fahrzeugausrüstung und Versicherungsklasse.",
    accept: "Angebot angenommen. Wir senden Auftrag und CMR-Hinweise.",
    decline: "Danke, wir verzichten auf dieses Angebot.",
  },
  fr: {
    greet: "Bonjour",
    counter: "Nous pouvons confirmer ce chargement à",
    askAdr: "Merci de confirmer le certificat ADR, le kit véhicule et la classe d'assurance.",
    accept: "Offre acceptée. Nous émettrons l'ordre et les instructions CMR.",
    decline: "Merci, nous ne donnerons pas suite à cette offre.",
  },
  it: {
    greet: "Buongiorno",
    counter: "Possiamo confermare questo carico a",
    askAdr: "Confermate certificato ADR, kit veicolo e classe assicurativa.",
    accept: "Offerta accettata. Emetteremo ordine e istruzioni CMR.",
    decline: "Grazie, rinunciamo a questa offerta.",
  },
  es: {
    greet: "Hola",
    counter: "Podemos confirmar esta carga en",
    askAdr: "Confirme certificado ADR, kit del vehículo y clase de seguro.",
    accept: "Oferta aceptada. Emitiremos la orden e instrucciones CMR.",
    decline: "Gracias, no seguiremos con esta oferta.",
  },
  nl: {
    greet: "Goedendag",
    counter: "Wij kunnen deze lading bevestigen voor",
    askAdr: "Bevestig ADR-bewijs, voertuigkit en verzekeringsklasse.",
    accept: "Aanbod aanvaard. Wij sturen de opdracht en CMR-instructies.",
    decline: "Dank u, wij gaan niet verder met dit aanbod.",
  },
  ro: {
    greet: "Bună ziua",
    counter: "Putem confirma această marfă la",
    askAdr: "Confirmați certificatul ADR, kitul vehiculului și clasa de asigurare.",
    accept: "Ofertă acceptată. Vom emite comanda și instrucțiunile CMR.",
    decline: "Mulțumim, nu continuăm cu această ofertă.",
  },
  lt: {
    greet: "Laba diena",
    counter: "Galime patvirtinti šį krovinį už",
    askAdr: "Patvirtinkite ADR pažymėjimą, transporto rinkinį ir draudimo klasę.",
    accept: "Pasiūlymas priimtas. Išrašysime užsakymą ir CMR instrukcijas.",
    decline: "Ačiū, šio pasiūlymo atsisakome.",
  },
  cz: {
    greet: "Dobrý den",
    counter: "Tuto zásilku můžeme potvrdit za",
    askAdr: "Potvrďte ADR osvědčení, výbavu vozidla a třídu pojištění.",
    accept: "Nabídka přijata. Vystavíme objednávku a pokyny CMR.",
    decline: "Děkujeme, tuto nabídku nevyužijeme.",
  },
  zh: {
    greet: "您好",
    counter: "我们可以按以下价格确认此票货物",
    askAdr: "请确认危险品申报、车辆资质和保险范围。",
    accept: "报价已接受。我们将签发运单。",
    decline: "谢谢，我们暂不接受此报价。",
  },
  ja: {
    greet: "こんにちは",
    counter: "この貨物を次の金額で確定できます",
    askAdr: "危険物申告、車両資格、保険範囲をご確認ください。",
    accept: "オファーを承諾しました。運送状を発行します。",
    decline: "ありがとうございます。今回は見送ります。",
  },
  ko: {
    greet: "안녕하세요",
    counter: "이 화물을 다음 금액으로 확정할 수 있습니다",
    askAdr: "위험물 신고, 차량 자격, 보험 범위를 확인해 주세요.",
    accept: "제안을 수락했습니다. 운송장을 발행하겠습니다.",
    decline: "감사합니다. 이번 제안은 진행하지 않겠습니다.",
  },
  ms: {
    greet: "Helo",
    counter: "Kami boleh sahkan muatan ini pada",
    askAdr: "Sila sahkan perisytiharan barang berbahaya, kelayakan kenderaan dan insurans.",
    accept: "Tawaran diterima. Kami akan keluarkan waybill.",
    decline: "Terima kasih, kami tidak meneruskan tawaran ini.",
  },
  th: {
    greet: "สวัสดี",
    counter: "เรายืนยันสินค้านี้ได้ที่ราคา",
    askAdr: "กรุณายืนยันเอกสารสินค้าอันตราย คุณสมบัติรถ และประกัน",
    accept: "รับข้อเสนอแล้ว เราจะออกใบตราส่ง",
    decline: "ขอบคุณ เราจะไม่รับข้อเสนอนี้",
  },
  vi: {
    greet: "Xin chào",
    counter: "Chúng tôi có thể xác nhận lô hàng này với giá",
    askAdr: "Vui lòng xác nhận khai báo hàng nguy hiểm, năng lực xe và bảo hiểm.",
    accept: "Đã chấp nhận đề nghị. Chúng tôi sẽ phát hành vận đơn.",
    decline: "Cảm ơn, chúng tôi sẽ không tiếp tục đề nghị này.",
  },
  hi: {
    greet: "नमस्ते",
    counter: "हम इस लोड की पुष्टि इस दर पर कर सकते हैं",
    askAdr: "कृपया खतरनाक माल घोषणा, वाहन योग्यता और बीमा की पुष्टि करें।",
    accept: "प्रस्ताव स्वीकार है। हम वेबिल जारी करेंगे।",
    decline: "धन्यवाद, हम यह प्रस्ताव नहीं लेंगे।",
  },
  ar: {
    greet: "مرحبا",
    counter: "يمكننا تأكيد هذه الشحنة بمبلغ",
    askAdr: "يرجى تأكيد إقرار البضائع الخطرة وتصريح المركبة والتأمين.",
    accept: "تم قبول العرض. سنصدر بوليصة الشحن.",
    decline: "شكرا، لن نتابع هذا العرض.",
  },
};

/**
 * @param {string} text
 * @param {string} from
 * @param {string} to
 */
export function translateText(text, from, to) {
  const source = String(text || "");
  if (!to || from === to) return { text: source, from, to, engine: "identity" };
  const dict = PHRASES[to] || PHRASES.en;
  let translated = source;
  Object.entries(PHRASES.en).forEach(([key, english]) => {
    if (translated.toLowerCase().includes(english.toLowerCase()) && dict[key]) {
      translated = translated.replace(new RegExp(english, "ig"), dict[key]);
    }
  });
  if (translated === source && dict.greet) {
    translated = `${dict.greet}. ${source}`;
  }
  return { text: translated, from: from || "en", to, engine: "phrase-table" };
}

/**
 * @param {{ intent: 'counter'|'accept'|'decline'|'adr', amount?: number, currency?: string, language?: string, loadRef?: string }} input
 */
export function draftNegotiationReply(input) {
  const lang = PHRASES[input.language] ? input.language : "en";
  const dict = PHRASES[lang];
  const amount = input.amount != null ? `${input.amount} ${input.currency || "EUR"}` : "";
  let body = dict.greet + ".";
  if (input.intent === "counter") body += ` ${dict.counter} ${amount}.`;
  if (input.intent === "accept") body += ` ${dict.accept}`;
  if (input.intent === "decline") body += ` ${dict.decline}`;
  if (input.intent === "adr") body += ` ${dict.askAdr}`;
  if (input.loadRef) body += ` Ref ${input.loadRef}.`;
  return { language: lang, text: body, engine: "rule-draft" };
}

export { PHRASES };

const englishErrors: Record<string, string> = {
  "AI yanıtı beklenen biçimde değil.": "The AI response could not be read.",
  "AI kotası doldu.": "The AI usage limit has been reached.",
  "Cilt profili okunamadı.": "Could not load your skin profile.",
  "Desteklenmeyen istek.": "This request is not supported.",
  "Gardırop okunamadı.": "Could not load your wardrobe.",
  "Geçersiz güzellik kategorisi.": "Choose a valid beauty category.",
  "Geçersiz sohbet geçmişi.": "The conversation history could not be read.",
  "Kombin oluşturulurken sunucu hatası oluştu.": "The service could not create outfits.",
  "Kullanım limiti kontrol edilemedi.": "Could not check the usage limit.",
  "Sunucu yapılandırması eksik.": "The service is currently unavailable.",
  "İşlem sırasında bir hata oluştu.": "Could not complete the request.",
  "İşlenmiş fotoğraf boş geldi.": "The processed photo was empty.",
  "İşlenmiş fotoğraf indirilemedi.": "Could not download the processed photo.",
  "İşlenmiş fotoğraf çok büyük.": "The processed photo is too large.",
  "Giriş yapmalısın.": "Please sign in.",
  "Oturum açmalısın.": "Please sign in.",
  "Oturum doğrulanamadı.": "Your session could not be verified.",
  "Geçersiz oturum.": "Your session has expired. Please sign in again.",
  "Geçersiz istek.": "Invalid request.",
  "Desteklenmeyen fotoğraf biçimi.": "This photo format is not supported.",
  "Geçerli bir fotoğraf seç.": "Choose a valid photo.",
  "Fotoğraf analiz edilemedi.": "Could not analyze the photo.",
  "Fotoğraf eksik veya çok büyük. Daha küçük JPEG yükle.": "The photo is missing or too large. Upload a smaller JPEG.",
  "Bugünkü 10 fotoğraf analizi hakkın doldu.": "You reached today's limit of 10 photo analyses.",
  "Bugünkü 3 fotoğraflı AI mesajı hakkın doldu. Yazışmaya devam edebilirsin.": "You reached today's limit of 3 AI messages with photos. You can still send text messages.",
  "Günlük 5 rutin analizi sınırına ulaşıldı.": "You reached the daily limit of 5 routine reviews.",
  "Toplam 100 arka plan kaldırma hakkın doldu.": "You reached your total limit of 100 background removals.",
  "Bugün için görsel arama sınırı doldu.": "You reached today's image search limit.",
  "Aylık sanal deneme hakkın doldu.": "You reached your monthly virtual try-on limit.",
  "Sanal deneme yalnızca aktif Premium üyelerde kullanılabilir.": "Virtual try-on requires an active Premium membership.",
  "AI kullanım kotası doldu. Daha sonra tekrar dene.": "The AI usage limit has been reached. Try again later.",
  "Kombin oluşturmak için en az iki kıyafet eklemelisin.": "Add at least two garments to create an outfit.",
  "Etkinlik 1-300, tarz en fazla 500 karakter olmalı.": "Enter 1–300 characters for the occasion and up to 500 for the style.",
  "İhtiyacını 1-300 karakterle anlat.": "Describe what you need in 1–300 characters.",
  "Mesaj 1-600 karakter olmalı.": "Enter a message between 1 and 600 characters.",
  "Fiyat veya bütçe geçersiz.": "Enter a valid price and budget.",
  "Kişisel öneriler için önce Cilt Profilim bölümünden cilt tipini seçmelisin.": "Select your skin type in My Skin Profile to get personalized recommendations.",
  "Denemek istediğin kıyafeti seç.": "Choose a garment to try on.",
  "Fotoğrafların sanal deneme için harici AI servisine gönderilmesine onay vermelisin.": "Consent to sending your photos to the external AI service for virtual try-on.",
  "Kullanmak istediğin kişinin fotoğrafına ilişkin iznin olmalı.": "You need permission to use this person's photo.",
  "Sanal deneme oluşturulamadı. Başarısız işlem hakkından düşmedi.": "Could not create the virtual try-on. The failed attempt did not use a credit.",
  "Öneriler şu anda alınamıyor. Daha sonra tekrar dene.": "Recommendations are unavailable right now. Try again later.",
};

function fallback(status: number) {
  switch (status) {
    case 400: return "Check your input and try again.";
    case 401: return "Please sign in again.";
    case 403: return "You don't have access to this action.";
    case 404: return "The requested item could not be found.";
    case 405: return "This action is not supported.";
    case 429: return "The usage limit has been reached. Try again later.";
    default: return "The service could not complete your request. Try again later.";
  }
}

export function withLocalizedErrors(handler: (request: Request) => Response | Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const response = await handler(request);
    const language = request.headers.get("accept-language")?.split(",")[0]?.trim().toLowerCase();
    if (!language?.startsWith("en") || !response.headers.get("content-type")?.includes("application/json")) {
      return response;
    }
    const body = await response.clone().json().catch(() => null);
    if (typeof body?.error !== "string") return response;
    return new Response(JSON.stringify({ ...body, error: englishErrors[body.error] ?? fallback(response.status) }), {
      status: response.status,
      headers: response.headers,
    });
  };
}

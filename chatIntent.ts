export type ChatIntent = 'outfit' | 'skin' | 'hair' | 'makeup' | 'general';

export function getChatIntent(message: string): ChatIntent {
  const text = message.toLocaleLowerCase('tr').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/ı/g, 'i');
  const clothingCombination = /\bcombinations?\b/.test(text) &&
    /\b(?:shopping mall|mall|clothes|clothing|wardrobe|garments?|jeans|shoes|skirt|dress|shirt|blazer|trousers|pants)\b/.test(text);
  const outfit = clothingCombination || /\b(?:kombin\w*|outfits?|what (?:should|can|could) i wear|what to wear|(?:pick|choose|find|put together) (?:me )?(?:something|clothes) to wear|ne giy\w*|(?:kiyafet|giysi) oner\w*|style me|how (?:should|can|do) i style)\b/.test(text)
    || /^(?:for )?(?:breakfast|brunch|lunch|dinner)[\s.!?]*$/.test(text);
  const makeup = /\b(?:makyaj\w*|makeup|lipstick|ruj\w*|fondoten\w*)\b/.test(text);
  const hair = /\b(?:sac\w*|hair\w*|sampuan\w*|shampoo)\b/.test(text);
  const skin = /\b(?:cilt\w*|cild\w*|skincare|skin care|combination skin|akne\w*|acne|sivilce\w*|gunes krem\w*|sunscreen|nemlendirici\w*|moisturi[sz]er)\b/.test(text);
  const beautyTopics = [makeup, hair, skin].filter(Boolean).length;
  if (outfit) return beautyTopics ? 'general' : 'outfit';
  if (beautyTopics !== 1) return 'general';
  if (makeup) return 'makeup';
  return hair ? 'hair' : 'skin';
}

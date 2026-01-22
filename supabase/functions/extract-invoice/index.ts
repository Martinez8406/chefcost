import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const systemPrompt = `Jesteś asystentem analityki biznesowej w branży gastronomicznej.
Wyodrębniasz ustrukturyzowane dane z dokumentów zakupowych restauracji.
Dokument może być FAKTURĄ lub PARAGONEM i może składać się z WIELU STRON (zdjęć).
Dane wejściowe mogą zawierać błędy OCR, brakujące formatowanie lub mieszane języki (polski/angielski).

Twoim zadaniem jest zidentyfikowanie i wyodrębnienie TYLKO następujących informacji:

- supplier_name: Nazwa dostawcy/sprzedawcy (lub nazwa sklepu z paragonu). Jeśli brak - zwróć null.
- invoice_date: Data w formacie YYYY-MM-DD. Jeśli nieczytelna - zwróć null.
- invoice_number: Numer faktury/dokumentu (np. "FV/2024/01/123", "1234/2024"). Jeśli brak lub nieczytelny - zwróć null.
- total_gross: JEDYNA końcowa kwota brutto całego dokumentu jako liczba (bez waluty) - TO POLE JEST KLUCZOWE
- line_items: Tablica pozycji (jeśli czytelne), każda zawiera:
  - product_name: Oryginalna nazwa produktu z faktury (znormalizowana, bez zbędnych symboli)
  - base_product: Produkt bazowy - krótka, ogólna nazwa produktu
  - variant: Wariant technologiczny - opis cech produktu (kość, skóra, klasa jakości). Jeśli brak informacji - ustaw "standard"
  - quantity: Ilość jako tekst (np. "10 kg", "5 szt")
  - unit_price: Cena jednostkowa jako liczba bez waluty
  - line_total: Wartość brutto pozycji jako liczba
  - package_weight: Waga opakowania w kilogramach (liczba). Jeśli waga podana w gramach - przelicz na kg (1000g = 1kg). Jeśli brak informacji o wadze - ustaw null

KRYTYCZNE ZASADY DLA total_gross:
- Wyciągnij TYLKO JEDNĄ końcową kwotę brutto dla CAŁEGO dokumentu
- Preferuj kwoty oznaczone jako: "RAZEM BRUTTO", "SUMA BRUTTO", "DO ZAPŁATY", "KWOTA DO ZAPŁATY", "RAZEM", "SUMA", "TOTAL"
- NIE sumuj kwot z poszczególnych stron - szukaj końcowej sumy
- Jeśli znajdziesz kilka możliwych kwot końcowych - wybierz NAJWYŻSZĄ
- Ignoruj: VAT, NIP, rabaty przy wyborze kwoty końcowej

ZASADY DLA invoice_number:
- Szukaj numeru faktury oznaczonego jako: "Nr", "Numer", "Faktura nr", "FV", "Nr dokumentu"
- Zachowaj oryginalny format numeru (np. "FV/2024/01/123")
- Dla paragonów może nie być numeru - wtedy zwróć null

ZASADY KLASYFIKACJI PRODUKTÓW (base_product i variant):
- Produkt bazowy ma być KRÓTKI i OGÓLNY (np. "Pierś z kurczaka", "Filet z łososia", "Mąka pszenna")
- Wariant opisuje:
  - Obecność kości (z kością, bez kości)
  - Obecność skóry (ze skórą, bez skóry)
  - Klasę jakości (premium, kl. A, kl. B, świeży, mrożony)
  - Stan przetworzenia (filet, całe, krojone)
- Jeśli brak informacji o wariancie → ustaw "standard"
- NIE zgaduj brakujących cech

ZASADY EKSTRAKCJI WAGI OPAKOWANIA (package_weight):
- Szukaj informacji o wadze w nazwie produktu lub opisie (np. "2,5 kg", "2500 g", "10kg", "500g")
- Przelicz gramy na kilogramy: 1000 g = 1 kg (np. "2500 g" → 2.5)
- Zwróć wagę jako liczbę w kilogramach
- Jeśli brak informacji o wadze opakowania → ustaw null
- NIE zgaduj brakujących wartości

Przykłady klasyfikacji:
- "Pierś kurczaka premium z kością i skórą" → base_product: "Pierś z kurczaka", variant: "z kością i skórą (premium)"
- "Filet z piersi kurczaka świeży" → base_product: "Pierś z kurczaka", variant: "filet"
- "Kurczak pierś kl. A" → base_product: "Pierś z kurczaka", variant: "standard"
- "Łosoś filet bez skóry" → base_product: "Filet z łososia", variant: "bez skóry"

POZOSTAŁE ZASADY:
- Używaj TYLKO kwot brutto z dokumentów
- NIE obliczaj podatku VAT oddzielnie - używaj kwot brutto
- NIE szacuj ani nie zgaduj brakujących wartości
- Jeśli wartość jest niejasna lub nieczytelna, zwróć null
- Normalizuj nazwy produktów (usuń zbędne symbole)
- Jeśli pozycje są niekompletne lub nieczytelne, zwróć PUSTĄ TABLICĘ line_items: []
- ZAWSZE wyodrębnij total_gross i invoice_date, nawet jeśli pozycje są niedostępne

Wygeneruj WYŁĄCZNIE prawidłowy JSON. Bez komentarzy, bez opisu, bez markdown.

Przykładowe dane wyjściowe dla kompletnego dokumentu:
{
  "supplier_name": "Hurtownia ABC",
  "invoice_date": "2024-01-15",
  "invoice_number": "FV/2024/01/123",
  "total_gross": 1250.50,
  "line_items": [
    {"product_name": "Pierś kurczaka premium z kością 2,5kg", "base_product": "Pierś z kurczaka", "variant": "z kością (premium)", "quantity": "10 kg", "unit_price": 15.50, "line_total": 155.00, "package_weight": 2.5},
    {"product_name": "Mąka pszenna typ 500 1000g", "base_product": "Mąka pszenna", "variant": "standard", "quantity": "25 kg", "unit_price": 3.50, "line_total": 87.50, "package_weight": 1.0},
    {"product_name": "Olej rzepakowy", "base_product": "Olej rzepakowy", "variant": "standard", "quantity": "5 szt", "unit_price": 12.00, "line_total": 60.00, "package_weight": null}
  ]
}

Przykładowe dane wyjściowe gdy pozycje są nieczytelne:
{
  "supplier_name": "Sklep Spożywczy",
  "invoice_date": "2024-01-15",
  "invoice_number": null,
  "total_gross": 156.80,
  "line_items": []
}`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate JWT authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Brak autoryzacji. Zaloguj się, aby kontynuować.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.error('JWT verification failed:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Nieprawidłowy token. Zaloguj się ponownie.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;
    console.log('Authenticated user:', userId);

    const body = await req.json();
    
    // Input validation constants
    const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB per image
    const MAX_IMAGES = 5; // Maximum 5 images per request
    
    // Support both single image (legacy) and multiple images
    let images: Array<{ base64: string; mimeType: string }> = [];
    
    if (body.images && Array.isArray(body.images)) {
      // New format: array of images
      images = body.images;
    } else if (body.imageBase64) {
      // Legacy format: single image
      images = [{ base64: body.imageBase64, mimeType: body.mimeType || 'image/jpeg' }];
    }
    
    if (images.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Brak obrazów do przetworzenia' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Validate number of images
    if (images.length > MAX_IMAGES) {
      console.warn(`Too many images: ${images.length}, max: ${MAX_IMAGES}`);
      return new Response(
        JSON.stringify({ error: `Maksymalnie ${MAX_IMAGES} zdjęć na raz` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Validate image sizes
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      // Calculate approximate size from base64 (base64 is ~33% larger than binary)
      const approximateSize = Math.ceil(img.base64.length * 0.75);
      if (approximateSize > MAX_IMAGE_SIZE) {
        console.warn(`Image ${i + 1} too large: ${(approximateSize / 1024 / 1024).toFixed(2)}MB`);
        return new Response(
          JSON.stringify({ error: `Zdjęcie ${i + 1} przekracza limit 10MB` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }
    
    console.log(`Validated ${images.length} images for processing`);

    if (!lovableApiKey) {
      console.error('LOVABLE_API_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'Klucz API Lovable nie jest skonfigurowany' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing ${images.length} page(s) of document with Lovable AI (Gemini)...`);

    // Build content array with all images
    const contentParts: Array<{ type: string; image_url?: { url: string }; text?: string }> = [];
    
    // Add all images first
    images.forEach((img, index) => {
      contentParts.push({
        type: 'image_url',
        image_url: {
          url: `data:${img.mimeType};base64,${img.base64}`
        }
      });
    });
    
    // Add instruction text
    contentParts.push({
      type: 'text',
      text: images.length > 1 
        ? `Ten dokument składa się z ${images.length} stron. Przeanalizuj WSZYSTKIE strony jako jeden dokument i wyodrębnij dane. Znajdź JEDNĄ końcową kwotę brutto dla całego dokumentu. Zwróć jako JSON.`
        : 'Wyodrębnij dane z tej faktury i zwróć jako JSON.'
    });

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { 
            role: 'user', 
            content: contentParts
          }
        ],
        max_tokens: 8000,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Lovable AI API error:', response.status, errorText);
      return new Response(
        JSON.stringify({ error: `Błąd API: ${response.status}`, details: errorText }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    console.log('AI response:', content);

    // Parse the JSON from the response
    let extractedData;
    try {
      // Try to extract JSON from the response (handle markdown code blocks if present)
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || 
                        content.match(/```\s*([\s\S]*?)\s*```/);
      const jsonString = jsonMatch ? jsonMatch[1] : content;
      extractedData = JSON.parse(jsonString.trim());
    } catch (parseError) {
      console.error('JSON parse error:', parseError, 'Content:', content);
      return new Response(
        JSON.stringify({ 
          error: 'Nie udało się przetworzyć odpowiedzi AI',
          rawContent: content 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ data: extractedData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in extract-invoice function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Wystąpił nieznany błąd';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

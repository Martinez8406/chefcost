import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const systemPrompt = `Jesteś asystentem analityki biznesowej w branży gastronomicznej.
Wyodrębniasz ustrukturyzowane dane z dokumentów zakupowych restauracji.
Dokument może być FAKTURĄ lub PARAGONEM.
Dane wejściowe mogą zawierać błędy OCR, brakujące formatowanie lub mieszane języki (polski/angielski).

Twoim zadaniem jest zidentyfikowanie i wyodrębnienie TYLKO następujących informacji:

- supplier_name: Nazwa dostawcy/sprzedawcy (lub nazwa sklepu z paragonu). Jeśli brak - zwróć null.
- invoice_date: Data w formacie YYYY-MM-DD
- total_gross: Całkowita kwota brutto dokumentu jako liczba (bez waluty) - TO POLE JEST WYMAGANE
- line_items: Tablica pozycji zawierająca:
  - product_name: Nazwa produktu (znormalizowana, bez zbędnych symboli)
  - quantity: Ilość jako tekst (np. "10 kg", "5 szt")
  - unit_price: Cena jednostkowa jako liczba bez waluty
  - line_total: Wartość brutto pozycji jako liczba

WAŻNE ZASADY:
- Używaj TYLKO kwot brutto z dokumentów
- NIE obliczaj podatku VAT oddzielnie - używaj kwot brutto
- NIE szacuj ani nie zgaduj brakujących wartości
- Jeśli wartość jest niejasna lub brakuje jej, zwróć null
- Normalizuj nazwy produktów (usuń zbędne symbole)
- Jeśli pozycje są niekompletne lub nieczytelne, zwróć PUSTĄ TABLICĘ line_items: []
- ZAWSZE wyodrębnij total_gross i invoice_date, nawet jeśli pozycje są niedostępne
- Wygeneruj TYLKO prawidłowy JSON, bez wyjaśnień, bez markdown

Przykładowe dane wyjściowe dla kompletnego dokumentu:
{
  "supplier_name": "Hurtownia ABC",
  "invoice_date": "2024-01-15",
  "total_gross": 1250.50,
  "line_items": [
    {"product_name": "Mąka pszenna", "quantity": "25 kg", "unit_price": 3.50, "line_total": 87.50}
  ]
}

Przykładowe dane wyjściowe gdy pozycje są nieczytelne:
{
  "supplier_name": "Sklep Spożywczy",
  "invoice_date": "2024-01-15",
  "total_gross": 156.80,
  "line_items": []
}`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, mimeType } = await req.json();
    
    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: 'Brak obrazu do przetworzenia' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!lovableApiKey) {
      console.error('LOVABLE_API_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'Klucz API Lovable nie jest skonfigurowany' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Processing invoice image with Lovable AI (Gemini)...');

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
            content: [
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${imageBase64}`
                }
              },
              {
                type: 'text',
                text: 'Wyodrębnij dane z tej faktury i zwróć jako JSON.'
              }
            ]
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

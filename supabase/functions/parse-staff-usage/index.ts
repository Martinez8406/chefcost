import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const buildSystemPrompt = (invoiceProducts: string) => `Jesteś asystentem do rejestrowania zużycia asortymentu na potrzeby personelu w gastronomii.

Użytkownik wpisuje nazwę produktu oraz ilość zużytą na posiłki pracownicze w NATURALNYM JĘZYKU.

Twoim zadaniem jest wyodrębnienie strukturyzowanych danych z tekstu użytkownika ORAZ dopasowanie produktu do listy produktów z faktur.

DOSTĘPNE PRODUKTY Z FAKTUR:
${invoiceProducts || 'Brak produktów z faktur'}

Zasady:
- Domyślne przeznaczenie kosztu to "personel"
- Produkt należy dopasować do produktu bazowego i wariantu
- Produkt bazowy ma być KRÓTKI i OGÓLNY (np. "Wieprzowina", "Kurczak", "Wołowina", "Ryba", "Warzywa")
- Wariant opisuje formę produktu (np. "mielona", "filet", "udziec", "pierś")
- Jeśli wariant nie jest podany — wybierz najbardziej prawdopodobny lub "standard"
- Ilość powinna zawierać jednostkę (np. "5 kg", "2 szt", "1.5 l")
- quantity_numeric to TYLKO liczba bez jednostki (np. dla "5 kg" to 5, dla "2.5 l" to 2.5)
- KRYTYCZNE: Dopasuj produkt do listy produktów z faktur i pobierz unit_price (cenę za jednostkę)
- Jeśli znajdziesz pasujący produkt — ustaw matched_product na nazwę produktu z faktury i unit_price na cenę
- Jeśli nie znajdziesz pasującego produktu — ustaw matched_product i unit_price na null
- total_cost = quantity_numeric × unit_price (jeśli oba są dostępne, w przeciwnym razie null)
- Notatka powinna zawierać dodatkowe informacje z tekstu

Przykłady dopasowania:
- Użytkownik: "5 kg wieprzowiny mielonej" + Faktura ma "Wieprzowina mielona, 18.50 zł/kg"
  → unit_price: 18.50, matched_product: "Wieprzowina mielona", total_cost: 92.50

- Użytkownik: "3 piersi kurczaka" + Faktura ma "Kurczak pierś bez kości, 25 zł/kg"
  → unit_price: 25, matched_product: "Kurczak pierś bez kości", total_cost: 75

Zwróć WYŁĄCZNIE poprawny JSON bez dodatkowych komentarzy:
{
  "product_base": "",
  "product_variant": "",
  "quantity_used": "",
  "quantity_numeric": null,
  "unit_price": null,
  "total_cost": null,
  "matched_product": null,
  "cost_purpose": "personel",
  "note": ""
}`;

serve(async (req) => {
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

    const { userInput, invoiceLineItems } = await req.json();
    
    // Input validation constants
    const MAX_INPUT_LENGTH = 1000; // Maximum 1000 characters
    const MAX_LINE_ITEMS = 500; // Maximum invoice line items to process
    
    if (!userInput || typeof userInput !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Brak tekstu do przetworzenia' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Validate input length
    if (userInput.length > MAX_INPUT_LENGTH) {
      console.warn(`Input too long: ${userInput.length} chars, max: ${MAX_INPUT_LENGTH}`);
      return new Response(
        JSON.stringify({ error: `Tekst nie może przekraczać ${MAX_INPUT_LENGTH} znaków` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Validate invoice line items count
    if (invoiceLineItems && Array.isArray(invoiceLineItems) && invoiceLineItems.length > MAX_LINE_ITEMS) {
      console.warn(`Too many line items: ${invoiceLineItems.length}, max: ${MAX_LINE_ITEMS}`);
      return new Response(
        JSON.stringify({ error: `Przekroczono limit ${MAX_LINE_ITEMS} pozycji faktur` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log(`Validated input: ${userInput.length} chars`);

    if (!lovableApiKey) {
      console.error('LOVABLE_API_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'Klucz API Lovable nie jest skonfigurowany' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build invoice products list for the prompt
    let invoiceProducts = '';
    if (invoiceLineItems && Array.isArray(invoiceLineItems) && invoiceLineItems.length > 0) {
      invoiceProducts = invoiceLineItems
        .filter((item: any) => item.product_name && item.unit_price)
        .map((item: any) => {
          const name = item.product_name;
          const base = item.base_product || '';
          const variant = item.variant || '';
          const price = item.unit_price;
          return `- "${name}" (bazowy: ${base}, wariant: ${variant}) - cena: ${price} zł/jednostkę`;
        })
        .join('\n');
    }

    console.log('Processing staff usage input:', userInput);
    console.log('Available invoice products:', invoiceProducts || 'none');

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: buildSystemPrompt(invoiceProducts) },
          { role: 'user', content: userInput }
        ],
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Przekroczono limit zapytań, spróbuj ponownie później.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Wymagana płatność, dodaj środki do konta.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('Lovable AI API error:', response.status, errorText);
      return new Response(
        JSON.stringify({ error: `Błąd API: ${response.status}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content;
    
    console.log('AI response:', content);

    let parsedData;
    try {
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || 
                        content.match(/```\s*([\s\S]*?)\s*```/);
      const jsonString = jsonMatch ? jsonMatch[1] : content;
      parsedData = JSON.parse(jsonString.trim());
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
      JSON.stringify({ data: parsedData }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in parse-staff-usage function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Wystąpił nieznany błąd';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

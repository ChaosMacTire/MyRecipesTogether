import { GoogleGenerativeAI } from '@google/generative-ai';

// Collect all available API keys
const API_KEYS = [
  import.meta.env.VITE_GOOGLE_AI_API_KEY,
  import.meta.env.VITE_GOOGLE_AI_API_KEY_2,
  import.meta.env.VITE_GOOGLE_AI_API_KEY_3,
  import.meta.env.VITE_GOOGLE_AI_API_KEY_4,
  import.meta.env.VITE_GOOGLE_AI_API_KEY_5,
].filter(Boolean);

// Models to try in order (first success wins)
const MODELS = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

console.log('Number of keys loaded:', API_KEYS.length);
console.log('Models available:', MODELS);

if (API_KEYS.length === 0) {
  console.warn('No Google AI API keys found. Google AI features will not work.');
}

let currentKeyIndex = 0;

function getGenAI() {
  const key = API_KEYS[currentKeyIndex];
  currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length;
  return new GoogleGenerativeAI(key, {
    apiVersion: 'v1beta',
  });
}

const CATEGORIES = [
  'entree', 'side', 'dessert', 'breakfast', 'appetizer', 'drink',
  'soup', 'salad', 'bread', 'sauce', 'snack', 'pasta', 'seafood',
  'vegetarian', 'vegan', 'other',
];

function buildSystemPrompt() {
  return `You are a recipe extraction assistant. Your job is to extract recipes from provided content. 

CRITICAL RULES:
- ONLY extract information that is explicitly present in the provided content.
- NEVER make up, guess, or hallucinate ingredients, instructions, or details.
- If the content doesn't contain a complete recipe, extract what's there.
- Do NOT use your training data to fill in missing information.
- Each ingredient must be a separate string in the array.
- Each instruction step must be a separate string in the array.
- Do NOT include markdown formatting, code fences, or any text outside the JSON object.
- The response must be parseable by JSON.parse().

Respond with ONLY a valid JSON object matching this schema:
{
  "title": "exact recipe title from the content",
  "category": "one of: ${CATEGORIES.join(', ')}",
  "ingredients": ["ingredient 1", "ingredient 2"],
  "instructions": ["step 1", "step 2"],
  "notes": "any tips or notes from the content, or empty string"
}`;
}

function buildUserPrompt(source, sourceType) {
  switch (sourceType) {
    case 'url':
      return `Extract the recipe from this URL. ONLY use information from the page content, do not make up or guess anything:\n${source}`;
    case 'text':
      return `Extract the recipe from the TEXT CONTENT below. ONLY use information explicitly written in this text. Do NOT make up, guess, or add any ingredients, instructions, or details that aren't in the text:\n\n${source}`;
    case 'image':
      return `Extract the recipe from this image. ONLY list ingredients and instructions that are clearly visible in the image. Do NOT make up or guess anything that isn't shown.`;
    default:
      return `Extract the recipe from this content. ONLY use what's provided, do not make up anything:\n\n${source}`;
  }
}

function extractJsonFromResponse(text) {
  let cleaned = text.trim();
  
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.slice(7);
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.slice(3);
  }
  if (cleaned.endsWith('```')) {
    cleaned = cleaned.slice(0, -3);
  }
  cleaned = cleaned.trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch (firstError) {
    console.warn('Initial JSON parse failed, attempting fixes...');
    
    try {
      let fixed = cleaned.replace(/,(?=\s*[}\]])/g, '');
      return JSON.parse(fixed);
    } catch (secondError) {
      console.warn('Fix 1 failed, attempting aggressive fix...');
      
      try {
        const title = cleaned.match(/"title"\s*:\s*"([^"]*)"/)?.[1] || '';
        const category = cleaned.match(/"category"\s*:\s*"([^"]*)"/)?.[1] || 'other';
        const notes = cleaned.match(/"notes"\s*:\s*"([^"]*)"/)?.[1] || '';
        
        const ingMatch = cleaned.match(/"ingredients"\s*:\s*\[([\s\S]*?)\]/);
        let ingredients = [];
        if (ingMatch) {
          ingredients = ingMatch[1]
            .split(',')
            .map(i => i.trim().replace(/^"|"$/g, ''))
            .filter(i => i.length > 0);
        }
        
        const instMatch = cleaned.match(/"instructions"\s*:\s*\[([\s\S]*?)\]/);
        let instructions = [];
        if (instMatch) {
          instructions = instMatch[1]
            .split(',')
            .map(i => i.trim().replace(/^"|"$/g, ''))
            .filter(i => i.length > 0);
        }
        
        return { title, category, ingredients, instructions, notes };
      } catch (thirdError) {
        console.error('All JSON fixes failed. Raw response:', text);
        throw new Error('Failed to parse recipe from AI response.');
      }
    }
  }
}

/**
 * Try to generate content, falling back through models and keys.
 */
async function generateWithFallback(contents, modelIndex = 0, keyRetryCount = 0) {
  if (modelIndex >= MODELS.length) {
    throw new Error('All models are currently unavailable. Please try again later.');
  }

  const modelName = MODELS[modelIndex];
  
  try {
    const genAI = getGenAI();
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: buildSystemPrompt(),
    });
    
    console.log(`Trying model: ${modelName}...`);
    const result = await model.generateContent(contents);
    console.log(`Success with model: ${modelName}`);
    return result.response.text();
  } catch (error) {
    const isOverloaded = error.message?.includes('503') || error.status === 503;
    const isQuotaError = error.message?.includes('quota') || 
                         error.message?.includes('429') ||
                         error.status === 429;

    if (isQuotaError && keyRetryCount < API_KEYS.length - 1) {
      console.warn(`Key exhausted on ${modelName}, trying next key...`);
      return generateWithFallback(contents, modelIndex, keyRetryCount + 1);
    }
    
    if (isOverloaded) {
      console.warn(`${modelName} overloaded, trying next model...`);
      return generateWithFallback(contents, modelIndex + 1, 0);
    }
    
    console.warn(`${modelName} failed: ${error.message}, trying next model...`);
    return generateWithFallback(contents, modelIndex + 1, 0);
  }
}

export async function extractRecipeFromUrl(url) {
  // First, try to fetch the page content ourselves
  let pageContent = '';
  try {
    const response = await fetch(url);
    const html = await response.text();
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    tempDiv.querySelectorAll('script, style, noscript, [aria-hidden="true"]').forEach(el => el.remove());
    pageContent = tempDiv.textContent || tempDiv.innerText || '';
    pageContent = pageContent.replace(/\s+/g, ' ').trim();
    
    if (pageContent.length > 15000) {
      pageContent = pageContent.substring(0, 15000);
    }
  } catch (error) {
    console.warn('Failed to fetch URL directly, falling back to AI-only extraction:', error.message);
  }

  const prompt = pageContent
    ? `Extract the recipe from this webpage content. ONLY use information explicitly in the content below. Do NOT make up or guess anything:\n\nURL: ${url}\n\nContent:\n${pageContent}`
    : buildUserPrompt(url, 'url');

  const text = await generateWithFallback(prompt);
  return extractJsonFromResponse(text);
}

export async function extractRecipeFromText(textContent) {
  // Stronger prompt that forces extraction from provided text only
  const prompt = `Extract the recipe from the TEXT CONTENT below. ONLY use information explicitly written in this text. Do NOT make up, guess, or add any ingredients, instructions, or details that aren't in the text. If the text doesn't contain a complete recipe, extract what's there.

TEXT CONTENT:
${textContent}

Respond with ONLY a valid JSON object matching this schema:
{
  "title": "recipe title from the text",
  "category": "best matching category from: ${CATEGORIES.join(', ')}",
  "ingredients": ["each ingredient as a separate string"],
  "instructions": ["each step as a separate string"],
  "notes": "any additional notes from the text, or empty string"
}`;

  const text = await generateWithFallback(prompt);
  return extractJsonFromResponse(text);
}

export async function extractRecipeFromImage(imageFile) {
  const base64 = await fileToBase64(imageFile);
  const mimeType = imageFile.type || 'image/jpeg';

  const text = await generateWithFallback([
    { text: 'Extract the recipe from this image. ONLY list ingredients and instructions that are clearly visible. Do NOT make up or guess anything.' },
    {
      inlineData: {
        mimeType,
        data: base64,
      },
    },
  ]);

  return extractJsonFromResponse(text);
}

export async function extractRecipeFromImageUrl(imageUrl) {
  const response = await fetch(imageUrl);
  const blob = await response.blob();
  const base64 = await blobToBase64(blob);
  const mimeType = blob.type || 'image/jpeg';

  const text = await generateWithFallback([
    { text: 'Extract the recipe from this image. ONLY list ingredients and instructions that are clearly visible. Do NOT make up or guess anything.' },
    {
      inlineData: {
        mimeType,
        data: base64,
      },
    },
  ]);

  return extractJsonFromResponse(text);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      const base64 = dataUrl.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
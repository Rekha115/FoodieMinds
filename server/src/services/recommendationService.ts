import { env } from '../config/env.js';
import type {
  MealRecommendationItem,
  MenuItemRecord,
  RecommendationRequest,
  RecommendationResponse
} from '../types/domain.js';
import { menuService } from './menuService.js';

export const recommendationService = {
  async recommendMeals(req: RecommendationRequest): Promise<RecommendationResponse> {
    const budget = Math.max(10, Number(req.budget) || 100);
    const maxPrepTime = Math.max(1, Number(req.maxPrepTime) || 20);
    const dietary = req.dietary || 'Any';
    const category = (req.category || '').trim();

    let candidates: MenuItemRecord[] = menuService.getDemoMenuItems();
    let includesLive = false;

    if (req.includeLiveMcp) {
      const live = await menuService.searchLiveSwiggyMenu({ query: category || 'meal' });
      if (live.ok && live.items.length > 0) {
        candidates = [...live.items, ...candidates];
        includesLive = true;
      }
    }

    const eligible = candidates.filter((item) => {
      if (item.price > budget) return false;
      if (item.prepMinutes > maxPrepTime) return false;
      if (dietary === 'Vegetarian' && !item.isVeg) return false;
      if (dietary === 'Non-Vegetarian' && item.isVeg) return false;
      if (category && category !== 'All' && item.category.toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      return true;
    });

    const ranked: MealRecommendationItem[] = eligible
      .map((item) => {
        // Prefer hearty meals/combos that make good use of the user's budget while staying fast
        const budgetFit = item.price / budget;
        const speedBonus = (maxPrepTime - item.prepMinutes) / maxPrepTime;
        const mealBonus = ['Meals', 'Combos'].includes(item.category) ? 0.25 : 0.1;
        const score = Number((budgetFit * 0.5 + speedBonus * 0.25 + mealBonus).toFixed(3));

        const savings = budget - item.price;
        const baseExplanation =
          `${item.description} Fits under your ₹${budget} budget (${savings > 0 ? `saves ₹${savings}` : 'exact budget fit'}) and prepares in ~${item.prepMinutes} min via ${item.vendorName}.`;

        return {
          item,
          score,
          withinBudget: true,
          withinTime: true,
          explanation: baseExplanation
        };
      })
      .sort((a, b) => b.score - a.score || b.item.price - a.item.price)
      .slice(0, 4);

    // Optional LLM natural-language explanations ONLY when real credentials exist
    let engine: 'rules_based' | 'llm_assisted' = 'rules_based';
    let engineLabel = 'Transparent Rules-Based Engine (Local Campus Dataset)';

    if (ranked.length > 0 && env.openaiApiKey && env.llmProvider.toLowerCase() === 'openai') {
      const enhanced = await tryOpenAiExplanations(ranked, req);
      if (enhanced) {
        engine = 'llm_assisted';
        engineLabel = 'Rules-Based Filter + OpenAI Natural-Language Explanations';
      }
    } else if (ranked.length > 0 && env.geminiApiKey && env.llmProvider.toLowerCase() === 'gemini') {
      const enhanced = await tryGeminiExplanations(ranked, req);
      if (enhanced) {
        engine = 'llm_assisted';
        engineLabel = 'Rules-Based Filter + Gemini Natural-Language Explanations';
      }
    }

    return {
      engine,
      engineLabel,
      filtersApplied: { budget, maxPrepTime, dietary, category, includeLiveMcp: includesLive },
      recommendations: ranked,
      sourceNote: includesLive
        ? 'Combines authorized live Swiggy MCP results with Demo Campus Vendor records (each card displays its exact source).'
        : 'Demo Vendor recommendations ranked deterministically from local campus menus — not live Swiggy restaurant availability.'
    };
  }
};

async function tryOpenAiExplanations(
  items: MealRecommendationItem[],
  req: RecommendationRequest
): Promise<boolean> {
  try {
    const prompt = `A college student wants a meal: budget ₹${req.budget}, max prep time ${req.maxPrepTime} min, preference ${req.dietary}. Write one concise 15-word explanation per item ID in JSON object format {"<id>": "<reason>"} for: ${items
      .map((r) => `${r.item.id}:${r.item.name}(₹${r.item.price},${r.item.prepMinutes}m)`)
      .join('; ')}`;

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 220
      })
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const text = json.choices?.[0]?.message?.content;
    if (!text) return false;
    const map = JSON.parse(text) as Record<string, string>;
    for (const r of items) {
      if (typeof map[String(r.item.id)] === 'string') {
        r.explanation = map[String(r.item.id)];
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function tryGeminiExplanations(
  items: MealRecommendationItem[],
  req: RecommendationRequest
): Promise<boolean> {
  try {
    const prompt = `A college student wants a meal: budget ₹${req.budget}, max prep time ${req.maxPrepTime} min, preference ${req.dietary}. Return ONLY JSON {"<id>": "<short 14-word student-friendly reason>"} for: ${items
      .map((r) => `${r.item.id}:${r.item.name}(₹${r.item.price},${r.item.prepMinutes}m)`)
      .join('; ')}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      }
    );
    if (!res.ok) return false;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return false;
    const map = JSON.parse(text) as Record<string, string>;
    for (const r of items) {
      if (typeof map[String(r.item.id)] === 'string') {
        r.explanation = map[String(r.item.id)];
      }
    }
    return true;
  } catch {
    return false;
  }
}

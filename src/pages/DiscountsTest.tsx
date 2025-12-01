import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

type Discount = {
  id: string;
  name: string;
  category: string;
  discount: string;
  link: string;
  status: string;
};

interface DiscountsTestProps {
  onNavigateBack: () => void;
}

type Message = {
  id: number;
  from: "bot" | "user";
  text: string;
};

type PreferenceCategory = "food" | "tech" | "software" | "mixed";
type Mood = "broke" | "treat" | "responsible" | "chaotic";

type Profile = {
  prefCategory: PreferenceCategory;
  mood: Mood;
  hatesSubscriptions: boolean;
  lovesSubscriptions: boolean;
  askedQuestions: Set<string>;
};

const initialProfile: Profile = {
  prefCategory: "mixed",
  mood: "broke",
  hatesSubscriptions: false,
  lovesSubscriptions: false,
  askedQuestions: new Set(),
};

const QUESTION_POOL = [
  {
    id: "focus",
    text: "What are you mostly trying to save money on right now?",
    options: [
      { label: "Food and delivery", apply: (p: Profile) => ({ ...p, prefCategory: "food" }) },
      { label: "Tech and gadgets", apply: (p: Profile) => ({ ...p, prefCategory: "tech" }) },
      { label: "Software and subscriptions", apply: (p: Profile) => ({ ...p, prefCategory: "software" }) },
      { label: "Honestly, everything", apply: (p: Profile) => ({ ...p, prefCategory: "mixed" }) },
    ],
  },
  {
    id: "mood",
    text: "How is your bank account feeling today?",
    options: [
      { label: "Actively on life support", apply: (p: Profile) => ({ ...p, mood: "broke" }) },
      { label: "I want a little treat", apply: (p: Profile) => ({ ...p, mood: "treat" }) },
      { label: "Trying to be responsible", apply: (p: Profile) => ({ ...p, mood: "responsible" }) },
      { label: "Pure financial chaos", apply: (p: Profile) => ({ ...p, mood: "chaotic" }) },
    ],
  },
  {
    id: "subs",
    text: "How do you feel about subscriptions?",
    options: [
      {
        label: "I hate them",
        apply: (p: Profile) => ({
          ...p,
          hatesSubscriptions: true,
          lovesSubscriptions: false,
        }),
      },
      {
        label: "I live on subscriptions",
        apply: (p: Profile) => ({
          ...p,
          lovesSubscriptions: true,
          hatesSubscriptions: false,
        }),
      },
      {
        label: "Neutral",
        apply: (p: Profile) => p,
      },
    ],
  },
];

function scoreDiscount(d: Discount, p: Profile) {
  let score = Math.random();

  if (p.prefCategory === "food" && d.category.includes("Food")) score += 4;
  if (p.prefCategory === "tech" && d.category.includes("Technology")) score += 4;
  if (p.prefCategory === "software" && d.category.includes("Software")) score += 4;

  const desc = d.discount.toLowerCase();
  const name = d.name.toLowerCase();

  const isSub =
    name.includes("adobe") ||
    name.includes("microsoft") ||
    name.includes("google") ||
    name.includes("notion") ||
    desc.includes("per month");

  if (p.hatesSubscriptions && isSub) score -= 3;
  if (p.lovesSubscriptions && isSub) score += 3;

  if (p.mood === "broke" && (desc.includes("free") || desc.includes("100%"))) {
    score += 4;
  }
  if (p.mood === "treat" && d.category.includes("Food")) score += 2;
  if (p.mood === "responsible" && d.category.includes("Software")) score += 2;
  if (p.mood === "chaotic") score += Math.random() * 3;

  return score;
}

export default function DiscountsTest({ onNavigateBack }: DiscountsTestProps) {
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [showAssistant, setShowAssistant] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [recommended, setRecommended] = useState<Discount | null>(null);

  useEffect(() => {
    async function fetchDiscounts() {
      const { data, error } = await supabase
        .from("discounts")
        .select("id, name, category, discount, link, status");

      if (error) {
        console.error("Error loading discounts:", error);
      }

      setDiscounts(data || []);
      setLoading(false);
    }
    fetchDiscounts();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(discounts.map((d) => d.category))),
    [discounts]
  );

  const filteredDiscounts = useMemo(() => {
    const term = search.toLowerCase();
    return discounts.filter((d) => {
      return (
        (categoryFilter === "All" || d.category === categoryFilter) &&
        (d.name.toLowerCase().includes(term) ||
          d.discount.toLowerCase().includes(term))
      );
    });
  }, [discounts, search, categoryFilter]);

  function openAssistant() {
    setShowAssistant(true);
    setMessages([
      {
        id: 0,
        from: "bot",
        text: "Hi. I will judge your life choices and choose a discount accordingly.",
      },
      { id: 1, from: "bot", text: QUESTION_POOL[0].text },
    ]);
    setProfile({ ...initialProfile, askedQuestions: new Set() });
    setQuestionIndex(0);
    setRecommended(null);
  }

  function handleAnswer(opt: { label: string; apply: (p: Profile) => Profile }) {
    const updatedProfile = opt.apply(profile);
    updatedProfile.askedQuestions.add(QUESTION_POOL[questionIndex].id);
    setProfile(updatedProfile);

    const nextIndex = questionIndex + 1;

    setMessages((prev) => [
      ...prev,
      { id: prev.length + 1, from: "user", text: opt.label },
    ]);

    if (nextIndex < QUESTION_POOL.length) {
      setMessages((prev) => [
        ...prev,
        {
          id: prev.length + 2,
          from: "bot",
          text: QUESTION_POOL[nextIndex].text,
        },
      ]);
      setQuestionIndex(nextIndex);
    } else {
      if (discounts.length === 0) {
        setRecommended(null);
        setMessages((prev) => [
          ...prev,
          {
            id: prev.length + 2,
            from: "bot",
            text: "I checked your discounts list and found… nothing. Tragic.",
          },
        ]);
        return;
      }

      const best = discounts.reduce((bestSoFar, curr) =>
        scoreDiscount(curr, updatedProfile) >
        scoreDiscount(bestSoFar, updatedProfile)
          ? curr
          : bestSoFar
      );

      setRecommended(best);
      setMessages((prev) => [
        ...prev,
        {
          id: prev.length + 2,
          from: "bot",
          text: "This is my final judgment. Scroll for your result.",
        },
      ]);
    }
  }

  function restartAssistant() {
    openAssistant();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-gray-500">Loading…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Student Discounts</h1>
        <div className="flex gap-2">
          <button
            onClick={onNavigateBack}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700 transition-colors shadow-sm"
          >
            Back to Dashboard
          </button>
          <button
            onClick={openAssistant}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors shadow-sm"
          >
            Open Discount Assistant
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <input
          className="border p-2 rounded w-full"
          placeholder="Search by name or discount…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="border p-2 rounded md:w-64"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="All">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Discounts grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredDiscounts.map((d) => (
          <div key={d.id} className="bg-white p-4 rounded shadow">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-semibold text-gray-900">{d.name}</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                {d.category}
              </span>
            </div>
            <p className="text-sm text-gray-700 mb-2">{d.discount}</p>
            <a
              href={d.link}
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 text-sm font-medium hover:underline"
            >
              Open
            </a>
          </div>
        ))}
      </div>

      {/* Modal Assistant */}
      {showAssistant && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50">
          <div className="bg-white p-6 rounded-lg w-full max-w-xl relative">
            <button
              onClick={() => setShowAssistant(false)}
              className="absolute top-3 right-3 text-gray-600"
            >
              X
            </button>

            <div className="mb-4">
              <h2 className="text-xl font-bold">Discount Assistant</h2>
              <p className="text-xs text-gray-500 mt-1">
                Powered by vibes, randomness, and questionable life choices. Absolutely not science.
              </p>
            </div>

            <div className="border p-3 h-64 overflow-y-auto mb-4 bg-gray-50">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`mb-2 ${m.from === "user" ? "text-right" : ""}`}
                >
                  <span className="inline-block bg-white px-3 py-2 rounded border text-sm">
                    {m.text}
                  </span>
                </div>
              ))}
            </div>

            {/* Answer buttons */}
            {!recommended && (
              <div className="grid gap-2">
                {QUESTION_POOL[questionIndex].options.map((o, i) => (
                  <button
                    key={i}
                    onClick={() => handleAnswer(o)}
                    className="border p-2 rounded hover:bg-gray-100 text-left text-sm"
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}

            {/* Recommendation + controls */}
            {recommended && (
              <>
                <div className="border p-4 rounded mt-4">
                  <h3 className="font-bold text-gray-900 mb-1">
                    {recommended.name}
                  </h3>
                  <p className="text-sm text-gray-700 mb-2">
                    {recommended.discount}
                  </p>
                  <a
                    className="text-blue-600 text-sm font-medium hover:underline"
                    href={recommended.link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open deal
                  </a>
                </div>

                <div className="flex justify-between mt-4">
                  <button
                    onClick={restartAssistant}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition-colors shadow-sm text-sm"
                  >
                    Start New Conversation
                  </button>

                  <button
                    onClick={() => setShowAssistant(false)}
                    className="px-4 py-2 bg-gray-600 text-white rounded-lg font-medium hover:bg-gray-700 transition-colors shadow-sm text-sm"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

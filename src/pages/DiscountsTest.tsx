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

export default function DiscountsTest() {
  const [discounts, setDiscounts] = useState<Discount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | string>("All");

  useEffect(() => {
    async function fetchDiscounts() {
      const { data, error } = await supabase
        .from("discounts")
        .select("id, name, category, discount, link, status")
        .order("category", { ascending: true })
        .order("name", { ascending: true });

      if (error) {
        console.error("Error loading discounts:", error);
      } else if (data) {
        setDiscounts(data as Discount[]);
      }
      setLoading(false);
    }

    fetchDiscounts();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    discounts.forEach((d) => set.add(d.category));
    return Array.from(set);
  }, [discounts]);

  const filteredDiscounts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return discounts.filter((d) => {
      const matchesCategory =
        categoryFilter === "All" || d.category === categoryFilter;

      const matchesSearch =
        term.length === 0 ||
        d.name.toLowerCase().includes(term) ||
        d.discount.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    });
  }, [discounts, search, categoryFilter]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-gray-500">Loading discounts...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Student Discounts</h1>
          <p className="text-gray-600 mt-2">
            Browse common student discounts for food, technology, and software.
            Use the search and filters to quickly find what is relevant to you.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
          <input
            type="text"
            placeholder="Search by name or discount..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full md:flex-1 px-3 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-sm"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as "All" | string)}
            className="w-full md:w-64 px-3 py-2 rounded-lg border border-gray-300 bg-white focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-sm"
          >
            <option value="All">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Results */}
        {filteredDiscounts.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
            <p className="text-gray-600">
              No discounts match your current search and filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDiscounts.map((d) => (
              <div
                key={d.id}
                className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="text-lg font-semibold text-gray-900">
                      {d.name}
                    </h2>
                    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                      {d.category}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 mb-2">{d.discount}</p>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <a
                    href={d.link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-blue-600 hover:underline break-all"
                  >
                    Open offer
                  </a>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      d.status === "Active"
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import PageLink from "../components/PageLink";
import { useState } from "react";
import { useApp } from "../context/AppContext";

const CATEGORIES = ["All", "Academic", "Design", "Tech", "Other"];

export default function Marketplace() {
  const { data } = useApp();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const activeServices = (data.services || []).filter(
    (service) => service.status === "active"
  );

  const filtered = activeServices.filter((service) => {
    const normalizedSearch = search.trim().toLowerCase();
    const matchesCategory =
      category === "All" || service.category === category;
    const matchesSearch =
      normalizedSearch.length === 0 ||
      service.title.toLowerCase().includes(normalizedSearch) ||
      service.description.toLowerCase().includes(normalizedSearch);

    return matchesCategory && matchesSearch;
  });

  const getSeller = (sellerId) =>
    data.users.find((user) => user.id === sellerId);

  return (
    <div className="page-container">
      <h1 className="page-title">Marketplace</h1>

      <div
        style={{
          display: "flex",
          gap: 12,
          marginBottom: 36,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: "1 1 280px", position: "relative" }}>
          <span
            style={{
              position: "absolute",
              left: 14,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: 18,
            }}
          >
            🔍
          </span>
          <input
            aria-label="Search services" placeholder="Search services..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ paddingLeft: 44 }}
          />
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              className={`filter-btn${category === item ? " active" : ""}`}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 0", color: "#777" }}>
          <p style={{ fontSize: 20, fontWeight: 700 }}>No services found.</p>
          <p style={{ marginTop: 8 }}>
            {activeServices.length === 0
              ? "No active services have been published in your college yet."
              : "Try a different search or category."}
          </p>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))",
            gap: 24,
          }}
        >
          {filtered.map((service) => {
            const seller = getSeller(service.sellerId);
            const sellerName =
              seller?.full_name || seller?.name || "Verified Student";
            const preview =
              service.description.length > 110
                ? `${service.description.slice(0, 110)}...`
                : service.description;

            return (
              <PageLink page="service-detail" id={service.id}
                key={service.id}
                className="card"
                style={{
                  cursor: "pointer",
                  transition: "transform 0.15s, box-shadow 0.15s",
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.transform = "translate(-2px,-2px)";
                  event.currentTarget.style.boxShadow = "var(--shadow-lg)";
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.transform = "";
                  event.currentTarget.style.boxShadow = "var(--shadow)";
                }}
              >
                <div style={{ marginBottom: 12 }}>
                  <span className="tag-yellow">{service.category}</span>
                  <p style={{ fontSize: 12, color: "#777", marginTop: 10 }}>
                    Delivery in {service.deliveryTime} days · {" "}
                    {service.revisionsAllowed} revisions
                  </p>
                </div>

                <h3
                  style={{
                    fontSize: 20,
                    fontWeight: 700,
                    marginBottom: 10,
                    lineHeight: 1.3,
                  }}
                >
                  {service.title}
                </h3>

                <p
                  style={{
                    fontSize: 14,
                    color: "#555",
                    lineHeight: 1.6,
                    marginBottom: 20,
                    minHeight: 66,
                  }}
                >
                  {preview}
                </p>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    borderTop: "var(--border)",
                    paddingTop: 14,
                  }}
                >
                  <span style={{ fontSize: 13, color: "#666" }}>
                    by {sellerName}
                  </span>
                  <div style={{ textAlign: "right" }}>
                    <p style={{ fontWeight: 800, fontSize: 22 }}>
                      {service.price} Tokens
                    </p>
                    
                  </div>
                </div>
              </PageLink>
            );
          })}
        </div>
      )}
    </div>
  );
}

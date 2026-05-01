import { useEffect, useId, useMemo, useState } from "react";
import {
  BadgeCheck,
  Bath,
  BedDouble,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  ClipboardCheck,
  DoorOpen,
  ExternalLink,
  Flag,
  Globe2,
  GraduationCap,
  Heart,
  Home,
  ListPlus,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  ThumbsUp,
  Users,
  Volume2,
  Wifi,
  X,
} from "lucide-react";
import { BASE_DORMS, BASE_UNIVERSITIES, NYU_FLOOR_PLANS_URL, NYU_SOURCE_URL } from "./data";

const STORAGE_KEY = "rate-my-dorm:v2";

const CATEGORIES = [
  { key: "rooms", label: "Rooms", icon: BedDouble },
  { key: "bathrooms", label: "Baths", icon: Bath },
  { key: "cleanliness", label: "Clean", icon: Sparkles },
  { key: "quiet", label: "Quiet", icon: Volume2 },
  { key: "social", label: "Social", icon: Users },
  { key: "location", label: "Location", icon: MapPin },
  { key: "amenities", label: "Amenities", icon: Wifi },
  { key: "value", label: "Value", icon: CircleDollarSign },
  { key: "safety", label: "Safety", icon: ShieldCheck },
];

const SORTS = [
  { value: "official", label: "Official order" },
  { value: "rating", label: "Highest rated" },
  { value: "reviews", label: "Most reviewed" },
  { value: "value", label: "Best value" },
  { value: "quiet", label: "Quietest" },
  { value: "social", label: "Most social" },
  { value: "name", label: "A to Z" },
];

const EMPTY_REVIEW = {
  title: "",
  body: "",
  pros: "",
  cons: "",
  tags: "",
  term: "Spring 2026",
  roomType: "",
  overall: 4,
  rooms: 4,
  bathrooms: 4,
  cleanliness: 4,
  quiet: 4,
  social: 4,
  location: 4,
  amenities: 4,
  value: 4,
  safety: 4,
  wouldLiveAgain: true,
  residentEmail: "",
};

const EMPTY_DORM_DRAFT = {
  name: "",
  campus: "",
  neighborhood: "",
  address: "",
  audience: "All Students",
  hallStyle: "Residence Hall",
  roomTypes: "",
  tags: "",
  sourceUrl: "",
  verifierEmail: "",
};

const EMPTY_UNIVERSITY_DRAFT = {
  name: "",
  shortName: "",
  city: "",
  region: "",
  country: "",
  website: "",
  sourceUrl: "",
  verifierEmail: "",
};

const DEFAULT_APP_DATA = {
  userUniversities: [],
  userDorms: [],
  userReviews: {},
  roomTypeSuggestions: {},
  helpfulVotes: {},
};

function readStoredData() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_APP_DATA, ...JSON.parse(raw) } : DEFAULT_APP_DATA;
  } catch {
    return DEFAULT_APP_DATA;
  }
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function uniqueById(items) {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function uniqueStrings(items) {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))];
}

function parseList(value) {
  return uniqueStrings(value.split(/[,;\n]/g));
}

function average(values) {
  const clean = values.filter((value) => typeof value === "number" && !Number.isNaN(value));
  if (!clean.length) return null;
  return clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

function clampRating(value) {
  const number = Number.parseFloat(value);
  if (Number.isNaN(number)) return 0;
  return Math.max(0, Math.min(5, number));
}

function hasVerificationSignal(sourceUrl, email) {
  return Boolean(sourceUrl.trim() || email.trim().includes("@"));
}

function universityLocation(university) {
  return [university.city, university.region, university.country].filter(Boolean).join(", ");
}

function dormSearchText(dorm) {
  return [
    dorm.name,
    dorm.campus,
    dorm.neighborhood,
    dorm.address,
    dorm.audience,
    dorm.hallStyle,
    dorm.borough,
    ...(dorm.tags || []),
    ...(dorm.roomTypes || []),
  ]
    .join(" ")
    .toLowerCase();
}

function getReviews(dorm, appData) {
  return [...(dorm.reviews || []), ...(appData.userReviews[dorm.id] || [])];
}

function getDormStats(dorm, appData) {
  const reviews = getReviews(dorm, appData);
  const overall = average(reviews.map((review) => review.overall));
  const categoryStats = Object.fromEntries(CATEGORIES.map(({ key }) => [key, average(reviews.map((review) => review[key]))]));
  const wouldLiveAgain =
    reviews.length > 0 ? Math.round((reviews.filter((review) => review.wouldLiveAgain).length / reviews.length) * 100) : null;
  const roomStats = Object.fromEntries(
    (dorm.roomTypes || []).map((roomType) => {
      const roomReviews = reviews.filter((review) => review.roomType === roomType);
      return [
        roomType,
        {
          count: roomReviews.length,
          overall: average(roomReviews.map((review) => review.overall)),
          wouldLiveAgain: roomReviews.length
            ? Math.round((roomReviews.filter((review) => review.wouldLiveAgain).length / roomReviews.length) * 100)
            : null,
        },
      ];
    }),
  );

  return {
    ...categoryStats,
    overall,
    reviewCount: reviews.length,
    wouldLiveAgain,
    roomStats,
  };
}

function ratingLabel(rating) {
  if (rating == null) return "New";
  if (rating >= 4.6) return "Elite";
  if (rating >= 4.1) return "Great";
  if (rating >= 3.6) return "Solid";
  if (rating >= 3.0) return "Mixed";
  return "Rough";
}

function formatRating(rating) {
  return rating == null ? "NR" : rating.toFixed(1);
}

function getRemoteId(result) {
  return `global-${slugify(`${result.name}-${result.country || "global"}`)}`;
}

function App() {
  const [appData, setAppData] = useState(readStoredData);
  const [selectedUniversityId, setSelectedUniversityId] = useState("new-york-university");
  const [selectedDormId, setSelectedDormId] = useState("nyu-brittany-hall");
  const [universityQuery, setUniversityQuery] = useState("");
  const [dormQuery, setDormQuery] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("All residents");
  const [styleFilter, setStyleFilter] = useState("All styles");
  const [sortBy, setSortBy] = useState("official");
  const [selectedRoomType, setSelectedRoomType] = useState("All room types");
  const [reviewDraft, setReviewDraft] = useState(EMPTY_REVIEW);
  const [dormDraft, setDormDraft] = useState(EMPTY_DORM_DRAFT);
  const [universityDraft, setUniversityDraft] = useState(EMPTY_UNIVERSITY_DRAFT);
  const [roomTypeDraft, setRoomTypeDraft] = useState({ name: "", evidence: "" });
  const [modal, setModal] = useState(null);
  const [remoteUniversities, setRemoteUniversities] = useState([]);
  const [remoteStatus, setRemoteStatus] = useState("idle");

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  }, [appData]);

  const universities = useMemo(() => uniqueById([...BASE_UNIVERSITIES, ...appData.userUniversities]), [appData.userUniversities]);

  const dorms = useMemo(() => {
    return [...BASE_DORMS, ...appData.userDorms].map((dorm, index) => {
      const suggestions = appData.roomTypeSuggestions[dorm.id] || [];
      const roomTypes = uniqueStrings([...(dorm.roomTypes || []), ...suggestions.map((suggestion) => suggestion.name)]);
      return {
        ...dorm,
        index,
        roomTypes,
        pendingRoomTypes: suggestions,
        computed: getDormStats({ ...dorm, roomTypes }, appData),
      };
    });
  }, [appData]);

  const selectedUniversity = universities.find((university) => university.id === selectedUniversityId) || universities[0];

  useEffect(() => {
    const query = universityQuery.trim();
    if (query.length < 3) {
      setRemoteUniversities([]);
      setRemoteStatus("idle");
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRemoteStatus("loading");
      try {
        const response = await fetch(`https://universities.hipolabs.com/search?name=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const results = await response.json();
        const mapped = results.slice(0, 24).map((result) => ({
          id: getRemoteId(result),
          name: result.name,
          country: result.country,
          website: result.domains?.[0] || result.web_pages?.[0]?.replace(/^https?:\/\//, "").replace(/\/$/, ""),
          source: "global-directory",
        }));
        setRemoteUniversities(mapped);
        setRemoteStatus("ready");
      } catch (error) {
        if (error.name !== "AbortError") setRemoteStatus("error");
      }
    }, 220);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [universityQuery]);

  const universityMatches = useMemo(() => {
    const query = universityQuery.trim().toLowerCase();
    const localMatches = universities.filter((university) => {
      if (!query) return university.pinned || university.id === "nyu-school-of-law" || university.country === "United States";
      return [university.name, university.shortName, university.city, university.region, university.country, university.website]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });

    const existingNames = new Set(localMatches.map((university) => `${university.name}-${university.country}`.toLowerCase()));
    const remoteMatches = remoteUniversities.filter(
      (university) => !existingNames.has(`${university.name}-${university.country}`.toLowerCase()),
    );

    return [...localMatches, ...remoteMatches]
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || a.name.localeCompare(b.name))
      .slice(0, query ? 36 : 22);
  }, [remoteUniversities, universities, universityQuery]);

  const universityDorms = useMemo(() => dorms.filter((dorm) => dorm.universityId === selectedUniversity.id), [dorms, selectedUniversity.id]);

  const audiences = useMemo(
    () => ["All residents", ...uniqueStrings(universityDorms.map((dorm) => dorm.audience || "All Students"))],
    [universityDorms],
  );

  const styles = useMemo(
    () => ["All styles", ...uniqueStrings(universityDorms.map((dorm) => dorm.hallStyle || "Residence Hall"))],
    [universityDorms],
  );

  const filteredDorms = useMemo(() => {
    const query = dormQuery.trim().toLowerCase();
    return universityDorms
      .filter((dorm) => {
        return (
          (!query || dormSearchText(dorm).includes(query)) &&
          (audienceFilter === "All residents" || dorm.audience === audienceFilter) &&
          (styleFilter === "All styles" || dorm.hallStyle === styleFilter)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "official") return a.index - b.index;
        if (sortBy === "reviews") return b.computed.reviewCount - a.computed.reviewCount || a.name.localeCompare(b.name);
        const left = sortBy === "rating" ? a.computed.overall : a.computed[sortBy];
        const right = sortBy === "rating" ? b.computed.overall : b.computed[sortBy];
        return (right ?? -1) - (left ?? -1) || a.name.localeCompare(b.name);
      });
  }, [audienceFilter, dormQuery, sortBy, styleFilter, universityDorms]);

  useEffect(() => {
    if (filteredDorms.length && !filteredDorms.some((dorm) => dorm.id === selectedDormId)) {
      setSelectedDormId(filteredDorms[0].id);
      return;
    }
    if (!filteredDorms.length) setSelectedDormId(null);
  }, [filteredDorms, selectedDormId]);

  const selectedDorm = filteredDorms.find((dorm) => dorm.id === selectedDormId) || universityDorms.find((dorm) => dorm.id === selectedDormId) || null;
  const selectedReviews = selectedDorm ? getReviews(selectedDorm, appData) : [];
  const visibleReviews =
    selectedRoomType === "All room types"
      ? selectedReviews
      : selectedReviews.filter((review) => review.roomType === selectedRoomType);
  const ratedDorms = universityDorms.filter((dorm) => dorm.computed.overall != null);
  const schoolAverage = average(ratedDorms.map((dorm) => dorm.computed.overall));
  const totalReviews = universityDorms.reduce((sum, dorm) => sum + dorm.computed.reviewCount, 0);

  useEffect(() => {
    if (!selectedDorm) return;
    setSelectedRoomType("All room types");
    setReviewDraft((current) => ({
      ...current,
      roomType: selectedDorm.roomTypes[0] || "",
    }));
  }, [selectedDorm?.id]);

  function persist(updater) {
    setAppData((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      return { ...DEFAULT_APP_DATA, ...next };
    });
  }

  function selectUniversity(university) {
    let target = universities.find((item) => item.id === university.id);
    if (!target) {
      target = {
        ...university,
        id: university.id || `global-${slugify(`${university.name}-${university.country || "global"}`)}`,
        verified: false,
        pendingVerification: true,
      };
      persist((current) => ({
        ...current,
        userUniversities: uniqueById([...current.userUniversities, target]),
      }));
    }
    setSelectedUniversityId(target.id);
    setDormQuery("");
    setAudienceFilter("All residents");
    setStyleFilter("All styles");
    setSelectedDormId(null);
  }

  function openDormModal() {
    setDormDraft({
      ...EMPTY_DORM_DRAFT,
      campus: selectedUniversity?.city || "",
      roomTypes: "Single, Double, Triple, Suite, Apartment",
    });
    setModal("dorm");
  }

  function submitDorm(event) {
    event.preventDefault();
    if (!selectedUniversity || !dormDraft.name.trim() || !dormDraft.roomTypes.trim()) return;

    const existing = dorms.find(
      (dorm) => dorm.universityId === selectedUniversity.id && dorm.name.trim().toLowerCase() === dormDraft.name.trim().toLowerCase(),
    );
    if (existing) {
      setSelectedDormId(existing.id);
      setModal(null);
      return;
    }

    const roomTypes = parseList(dormDraft.roomTypes);
    const now = Date.now();
    const dorm = {
      id: `${selectedUniversity.id}-${slugify(dormDraft.name)}-${now}`,
      universityId: selectedUniversity.id,
      name: dormDraft.name.trim(),
      campus: dormDraft.campus.trim() || selectedUniversity.city || "Main Campus",
      neighborhood: dormDraft.neighborhood.trim(),
      address: dormDraft.address.trim(),
      audience: dormDraft.audience.trim() || "All Students",
      hallStyle: dormDraft.hallStyle.trim() || "Residence Hall",
      roomTypes,
      tags: parseList(dormDraft.tags),
      sourceUrl: dormDraft.sourceUrl.trim(),
      verifierEmail: dormDraft.verifierEmail.trim(),
      verified: false,
      pendingVerification: true,
      addedAt: new Date(now).toISOString(),
    };

    persist((current) => ({ ...current, userDorms: [dorm, ...current.userDorms] }));
    setSelectedDormId(dorm.id);
    setModal(null);
  }

  function submitUniversity(event) {
    event.preventDefault();
    if (!universityDraft.name.trim()) return;

    const idBase = slugify(universityDraft.name);
    const id = universities.some((university) => university.id === idBase) ? `${idBase}-${Date.now()}` : idBase;
    const university = {
      id,
      name: universityDraft.name.trim(),
      shortName: universityDraft.shortName.trim(),
      city: universityDraft.city.trim(),
      region: universityDraft.region.trim(),
      country: universityDraft.country.trim(),
      website: universityDraft.website.trim(),
      sourceUrl: universityDraft.sourceUrl.trim(),
      verifierEmail: universityDraft.verifierEmail.trim(),
      verified: false,
      pendingVerification: true,
    };

    persist((current) => ({ ...current, userUniversities: uniqueById([university, ...current.userUniversities]) }));
    setUniversityDraft(EMPTY_UNIVERSITY_DRAFT);
    setSelectedUniversityId(id);
    setModal(null);
  }

  function submitReview(event) {
    event.preventDefault();
    if (!selectedDorm || !reviewDraft.title.trim() || !reviewDraft.body.trim() || !reviewDraft.roomType.trim()) return;

    const now = Date.now();
    const review = {
      ...reviewDraft,
      id: `review-${selectedDorm.id}-${now}`,
      title: reviewDraft.title.trim(),
      body: reviewDraft.body.trim(),
      pros: reviewDraft.pros.trim(),
      cons: reviewDraft.cons.trim(),
      tags: parseList(reviewDraft.tags),
      author: reviewDraft.residentEmail.trim() ? "Verified resident" : "Anonymous resident",
      verificationStatus: reviewDraft.residentEmail.trim() ? "verified" : "unverified",
      createdAt: new Date(now).toISOString(),
      overall: clampRating(reviewDraft.overall),
      rooms: clampRating(reviewDraft.rooms),
      bathrooms: clampRating(reviewDraft.bathrooms),
      cleanliness: clampRating(reviewDraft.cleanliness),
      quiet: clampRating(reviewDraft.quiet),
      social: clampRating(reviewDraft.social),
      location: clampRating(reviewDraft.location),
      amenities: clampRating(reviewDraft.amenities),
      value: clampRating(reviewDraft.value),
      safety: clampRating(reviewDraft.safety),
    };

    persist((current) => ({
      ...current,
      userReviews: {
        ...current.userReviews,
        [selectedDorm.id]: [review, ...(current.userReviews[selectedDorm.id] || [])],
      },
    }));
    setReviewDraft({ ...EMPTY_REVIEW, roomType: selectedDorm.roomTypes[0] || "" });
  }

  function submitRoomType(event) {
    event.preventDefault();
    if (!selectedDorm || !roomTypeDraft.name.trim() || !roomTypeDraft.evidence.trim()) return;
    const suggestion = {
      id: `room-type-${selectedDorm.id}-${Date.now()}`,
      name: roomTypeDraft.name.trim(),
      evidence: roomTypeDraft.evidence.trim(),
      status: "pending",
    };
    persist((current) => ({
      ...current,
      roomTypeSuggestions: {
        ...current.roomTypeSuggestions,
        [selectedDorm.id]: [suggestion, ...(current.roomTypeSuggestions[selectedDorm.id] || [])],
      },
    }));
    setRoomTypeDraft({ name: "", evidence: "" });
  }

  function markHelpful(reviewId) {
    persist((current) => ({
      ...current,
      helpfulVotes: {
        ...current.helpfulVotes,
        [reviewId]: (current.helpfulVotes[reviewId] || 0) + 1,
      },
    }));
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Rate My Dorm home">
          <span className="brand-mark">
            <Home size={20} />
          </span>
          <span>
            <strong>Rate My Dorm</strong>
            <small>NYU first, every school next</small>
          </span>
        </a>

        <div className="global-search">
          <Search size={18} />
          <input
            aria-label="Search universities"
            placeholder="Search any university..."
            value={universityQuery}
            onChange={(event) => setUniversityQuery(event.target.value)}
          />
        </div>

        <div className="top-actions">
          <button className="ghost-button" type="button" onClick={() => setModal("university")}>
            <Globe2 size={17} />
            <span>Add school</span>
          </button>
          <button className="primary-button" type="button" onClick={openDormModal}>
            <Plus size={17} />
            <span>Add dorm</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="university-panel" aria-label="Universities">
          <div className="panel-title">
            <GraduationCap size={18} />
            <span>Universities</span>
          </div>

          <div className="nyu-source">
            <BadgeCheck size={18} />
            <div>
              <strong>NYU residence halls loaded</strong>
              <a href={NYU_SOURCE_URL} target="_blank" rel="noreferrer">
                Official source <ExternalLink size={12} />
              </a>
            </div>
          </div>

          <div className="university-list">
            {universityMatches.map((university) => (
              <button
                className={`university-row ${university.id === selectedUniversity.id ? "selected" : ""}`}
                key={university.id}
                type="button"
                onClick={() => selectUniversity(university)}
              >
                <span className="school-avatar">{university.shortName?.slice(0, 3) || university.name.slice(0, 2)}</span>
                <span>
                  <strong>{university.name}</strong>
                  <small>{universityLocation(university) || university.website || "Global university"}</small>
                </span>
                {university.verified ? <BadgeCheck size={16} /> : university.source === "global-directory" ? <Globe2 size={16} /> : null}
              </button>
            ))}
          </div>

          {remoteStatus === "loading" && <p className="microcopy">Searching global directory...</p>}
          {remoteStatus === "error" && <p className="microcopy">Global lookup paused. Local schools still work.</p>}
        </aside>

        <section className="results-panel" aria-label="Dorm results">
          <div className="school-heading">
            <div>
              <span className="eyebrow">{selectedUniversity.pinned ? "Pinned first" : selectedUniversity.country || "Global"}</span>
              <h1>{selectedUniversity.name}</h1>
              <p>{universityLocation(selectedUniversity) || selectedUniversity.website || "Community-added school"}</p>
            </div>
            <div className="score-tile">
              <strong>{formatRating(schoolAverage)}</strong>
              <span>{totalReviews} ratings</span>
            </div>
          </div>

          <div className="filter-bar">
            <div className="dorm-search">
              <Search size={17} />
              <input
                aria-label="Search dorms"
                placeholder="Search dorms, room types, neighborhoods..."
                value={dormQuery}
                onChange={(event) => setDormQuery(event.target.value)}
              />
            </div>

            <label className="select-field">
              <span>Residents</span>
              <select value={audienceFilter} onChange={(event) => setAudienceFilter(event.target.value)}>
                {audiences.map((audience) => (
                  <option key={audience}>{audience}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>

            <label className="select-field">
              <span>Style</span>
              <select value={styleFilter} onChange={(event) => setStyleFilter(event.target.value)}>
                {styles.map((style) => (
                  <option key={style}>{style}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>

            <label className="select-field">
              <span>Sort</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                {SORTS.map((sort) => (
                  <option key={sort.value} value={sort.value}>
                    {sort.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
          </div>

          <div className="result-summary">
            <SlidersHorizontal size={16} />
            <span>
              {filteredDorms.length} of {universityDorms.length} dorms
            </span>
          </div>

          <div className="dorm-list">
            {filteredDorms.length ? (
              filteredDorms.map((dorm) => (
                <DormCard
                  dorm={dorm}
                  key={dorm.id}
                  selected={dorm.id === selectedDorm?.id}
                  onSelect={() => setSelectedDormId(dorm.id)}
                />
              ))
            ) : (
              <div className="empty-state">
                <ListPlus size={30} />
                <strong>No dorms listed yet.</strong>
                <span>{selectedUniversity.name} can start with the first community submission.</span>
                <button className="primary-button" type="button" onClick={openDormModal}>
                  <Plus size={17} />
                  Add dorm
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="detail-panel" aria-label="Dorm details">
          {selectedDorm ? (
            <>
              <div className="detail-visual">
                <DormArt dorm={selectedDorm} />
                <div className="detail-badge">
                  <strong>{formatRating(selectedDorm.computed.overall)}</strong>
                  <span>{ratingLabel(selectedDorm.computed.overall)}</span>
                </div>
              </div>

              <div className="detail-content">
                <div className="detail-title">
                  <div>
                    <span className="eyebrow">{selectedDorm.hallStyle}</span>
                    <h2>{selectedDorm.name}</h2>
                    <p>
                      {selectedDorm.campus} · {selectedDorm.neighborhood || selectedDorm.borough || selectedUniversity.name}
                    </p>
                  </div>
                  <VerificationBadge item={selectedDorm} />
                </div>

                <div className="facts-grid">
                  <Fact icon={MessageSquare} value={selectedDorm.computed.reviewCount} label="ratings" />
                  <Fact icon={Heart} value={selectedDorm.computed.wouldLiveAgain == null ? "NR" : `${selectedDorm.computed.wouldLiveAgain}%`} label="live again" />
                  <Fact icon={DoorOpen} value={selectedDorm.roomTypes.length} label="room types" />
                </div>

                <div className="tag-row">
                  {[selectedDorm.audience, ...(selectedDorm.tags || [])].filter(Boolean).map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>

                <div className="address-line">
                  <MapPin size={16} />
                  <span>{selectedDorm.address || "Address pending verification"}</span>
                  {selectedDorm.sourceUrl && (
                    <a href={selectedDorm.sourceUrl} target="_blank" rel="noreferrer">
                      Source <ExternalLink size={12} />
                    </a>
                  )}
                </div>

                <section className="room-type-section">
                  <div className="section-title">
                    <h3>Room types</h3>
                    {selectedDorm.id.startsWith("nyu-") && (
                      <a href={NYU_FLOOR_PLANS_URL} target="_blank" rel="noreferrer">
                        Floor plans <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

                  <div className="room-type-grid">
                    <button
                      className={`room-type-card ${selectedRoomType === "All room types" ? "selected" : ""}`}
                      type="button"
                      onClick={() => setSelectedRoomType("All room types")}
                    >
                      <strong>All room types</strong>
                      <span>{selectedReviews.length} ratings</span>
                    </button>
                    {selectedDorm.roomTypes.map((roomType) => {
                      const stats = selectedDorm.computed.roomStats[roomType] || {};
                      const pending = selectedDorm.pendingRoomTypes.some((suggestion) => suggestion.name === roomType);
                      return (
                        <button
                          className={`room-type-card ${selectedRoomType === roomType ? "selected" : ""}`}
                          key={roomType}
                          type="button"
                          onClick={() => setSelectedRoomType(roomType)}
                        >
                          <strong>{roomType}</strong>
                          <span>
                            {formatRating(stats.overall)} · {stats.count || 0} ratings
                          </span>
                          {pending && <small>Pending verification</small>}
                        </button>
                      );
                    })}
                  </div>

                  <form className="inline-form" onSubmit={submitRoomType}>
                    <input
                      aria-label="Suggest room type"
                      placeholder="Suggest room type"
                      value={roomTypeDraft.name}
                      onChange={(event) => setRoomTypeDraft((current) => ({ ...current, name: event.target.value }))}
                    />
                    <input
                      aria-label="Verification source"
                      placeholder="Source URL or school email"
                      value={roomTypeDraft.evidence}
                      onChange={(event) => setRoomTypeDraft((current) => ({ ...current, evidence: event.target.value }))}
                    />
                    <button className="icon-button" type="submit" aria-label="Submit room type">
                      <Plus size={17} />
                    </button>
                  </form>
                </section>

                <div className="score-grid">
                  {CATEGORIES.map((category) => (
                    <ScoreMeter category={category} key={category.key} score={selectedDorm.computed[category.key]} />
                  ))}
                </div>

                <section className="review-section">
                  <div className="section-title">
                    <h3>Reviews</h3>
                    <span>{visibleReviews.length}</span>
                  </div>
                  <div className="review-list">
                    {visibleReviews.length ? (
                      visibleReviews.map((review) => (
                        <ReviewCard
                          helpfulVotes={appData.helpfulVotes[review.id] || 0}
                          key={review.id}
                          onHelpful={() => markHelpful(review.id)}
                          review={review}
                        />
                      ))
                    ) : (
                      <div className="mini-empty">
                        <MessageSquare size={22} />
                        <span>No reviews for this selection yet.</span>
                      </div>
                    )}
                  </div>
                </section>

                <ReviewForm
                  draft={reviewDraft}
                  dorm={selectedDorm}
                  onChange={(key, value) => setReviewDraft((current) => ({ ...current, [key]: value }))}
                  onSubmit={submitReview}
                />
              </div>
            </>
          ) : (
            <div className="empty-detail">
              <Building2 size={36} />
              <strong>Select or add a dorm.</strong>
              <button className="primary-button" type="button" onClick={openDormModal}>
                <Plus size={17} />
                Add dorm
              </button>
            </div>
          )}
        </section>
      </main>

      {modal === "dorm" && (
        <Modal title={`Add dorm to ${selectedUniversity.name}`} onClose={() => setModal(null)}>
          <form className="modal-form" onSubmit={submitDorm}>
            <FormField label="Dorm name" value={dormDraft.name} onChange={(value) => setDormDraft((current) => ({ ...current, name: value }))} required />
            <div className="two-col">
              <FormField label="Campus" value={dormDraft.campus} onChange={(value) => setDormDraft((current) => ({ ...current, campus: value }))} />
              <FormField label="Neighborhood" value={dormDraft.neighborhood} onChange={(value) => setDormDraft((current) => ({ ...current, neighborhood: value }))} />
            </div>
            <FormField label="Address" value={dormDraft.address} onChange={(value) => setDormDraft((current) => ({ ...current, address: value }))} />
            <div className="two-col">
              <FormField label="Residents" value={dormDraft.audience} onChange={(value) => setDormDraft((current) => ({ ...current, audience: value }))} />
              <FormField label="Hall style" value={dormDraft.hallStyle} onChange={(value) => setDormDraft((current) => ({ ...current, hallStyle: value }))} />
            </div>
            <FormField
              label="Room types"
              value={dormDraft.roomTypes}
              onChange={(value) => setDormDraft((current) => ({ ...current, roomTypes: value }))}
              required
            />
            <FormField label="Tags" value={dormDraft.tags} onChange={(value) => setDormDraft((current) => ({ ...current, tags: value }))} />
            <div className="two-col">
              <FormField
                label="Official source URL"
                value={dormDraft.sourceUrl}
                onChange={(value) => setDormDraft((current) => ({ ...current, sourceUrl: value }))}
              />
              <FormField
                label="School email"
                value={dormDraft.verifierEmail}
                onChange={(value) => setDormDraft((current) => ({ ...current, verifierEmail: value }))}
              />
            </div>
            <div className={hasVerificationSignal(dormDraft.sourceUrl, dormDraft.verifierEmail) ? "verify-note good" : "verify-note"}>
              <ClipboardCheck size={16} />
              <span>{hasVerificationSignal(dormDraft.sourceUrl, dormDraft.verifierEmail) ? "Ready for verification queue" : "Add a source or school email for verification"}</span>
            </div>
            <button className="primary-button full" type="submit">
              <Plus size={17} />
              Add dorm
            </button>
          </form>
        </Modal>
      )}

      {modal === "university" && (
        <Modal title="Add university" onClose={() => setModal(null)}>
          <form className="modal-form" onSubmit={submitUniversity}>
            <FormField
              label="University name"
              value={universityDraft.name}
              onChange={(value) => setUniversityDraft((current) => ({ ...current, name: value }))}
              required
            />
            <div className="two-col">
              <FormField label="Short name" value={universityDraft.shortName} onChange={(value) => setUniversityDraft((current) => ({ ...current, shortName: value }))} />
              <FormField label="Country" value={universityDraft.country} onChange={(value) => setUniversityDraft((current) => ({ ...current, country: value }))} />
            </div>
            <div className="two-col">
              <FormField label="City" value={universityDraft.city} onChange={(value) => setUniversityDraft((current) => ({ ...current, city: value }))} />
              <FormField label="Region" value={universityDraft.region} onChange={(value) => setUniversityDraft((current) => ({ ...current, region: value }))} />
            </div>
            <FormField label="Website" value={universityDraft.website} onChange={(value) => setUniversityDraft((current) => ({ ...current, website: value }))} />
            <div className="two-col">
              <FormField
                label="Official source URL"
                value={universityDraft.sourceUrl}
                onChange={(value) => setUniversityDraft((current) => ({ ...current, sourceUrl: value }))}
              />
              <FormField
                label="School email"
                value={universityDraft.verifierEmail}
                onChange={(value) => setUniversityDraft((current) => ({ ...current, verifierEmail: value }))}
              />
            </div>
            <button className="primary-button full" type="submit">
              <Globe2 size={17} />
              Add university
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function DormCard({ dorm, selected, onSelect }) {
  return (
    <button className={`dorm-card ${selected ? "selected" : ""}`} type="button" onClick={onSelect}>
      <DormArt dorm={dorm} compact />
      <div className="dorm-card-body">
        <div className="card-mainline">
          <div>
            <h2>{dorm.name}</h2>
            <p>
              {dorm.campus} · {dorm.neighborhood || dorm.borough || dorm.hallStyle}
            </p>
          </div>
          <span className="rating-chip">
            <strong>{formatRating(dorm.computed.overall)}</strong>
            <small>{ratingLabel(dorm.computed.overall)}</small>
          </span>
        </div>
        <div className="mini-metrics">
          <span>
            <MessageSquare size={14} />
            {dorm.computed.reviewCount} ratings
          </span>
          <span>
            <DoorOpen size={14} />
            {dorm.roomTypes.length} room types
          </span>
          <span>
            <Heart size={14} />
            {dorm.computed.wouldLiveAgain == null ? "NR" : `${dorm.computed.wouldLiveAgain}%`} again
          </span>
        </div>
        <div className="card-tags">
          {[dorm.audience, dorm.hallStyle, ...(dorm.tags || [])].filter(Boolean).slice(0, 4).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      </div>
    </button>
  );
}

function DormArt({ dorm, compact = false }) {
  const rawId = useId();
  const gradientId = `hall-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const colors = dorm.verified ? ["#4f46e5", "#00a7a5", "#f7c948", "#20233a"] : ["#64748b", "#d97706", "#f3f4f6", "#1f2937"];

  return (
    <svg className={compact ? "dorm-art compact" : "dorm-art"} viewBox="0 0 420 260" role="img" aria-label={`${dorm.name} residence hall`}>
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor={colors[0]} />
          <stop offset="100%" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <rect width="420" height="260" rx="20" fill="#f9fafb" />
      <path d="M0 184 C80 148 137 207 214 169 C292 130 334 166 420 132 V260 H0 Z" fill={colors[2]} opacity="0.65" />
      <rect x="78" y="78" width="264" height="148" rx="12" fill={`url(#${gradientId})`} />
      <path d="M55 91 L210 35 L365 91 L352 115 L210 65 L68 115 Z" fill={colors[3]} />
      <rect x="105" y="105" width="42" height="36" rx="5" fill="#ffffff" opacity="0.86" />
      <rect x="166" y="105" width="42" height="36" rx="5" fill="#ffffff" opacity="0.86" />
      <rect x="227" y="105" width="42" height="36" rx="5" fill="#ffffff" opacity="0.86" />
      <rect x="288" y="105" width="28" height="36" rx="5" fill="#ffffff" opacity="0.86" />
      <rect x="105" y="160" width="42" height="42" rx="5" fill="#ffffff" opacity="0.74" />
      <rect x="166" y="160" width="42" height="42" rx="5" fill="#ffffff" opacity="0.74" />
      <rect x="227" y="160" width="42" height="42" rx="5" fill="#ffffff" opacity="0.74" />
      <rect x="288" y="160" width="28" height="42" rx="5" fill="#ffffff" opacity="0.74" />
      <rect x="188" y="176" width="44" height="50" rx="8" fill={colors[3]} />
      <path d="M45 226 H375" stroke={colors[3]} strokeWidth="9" strokeLinecap="round" opacity="0.22" />
    </svg>
  );
}

function VerificationBadge({ item }) {
  if (item.verified) {
    return (
      <span className="verified-pill">
        <BadgeCheck size={15} />
        Verified
      </span>
    );
  }
  return (
    <span className="pending-pill">
      <Flag size={15} />
      Pending
    </span>
  );
}

function Fact({ icon: Icon, value, label }) {
  return (
    <div className="fact-card">
      <Icon size={18} />
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function ScoreMeter({ category, score }) {
  const Icon = category.icon;
  const width = score == null ? "0%" : `${(score / 5) * 100}%`;

  return (
    <div className="score-meter">
      <div className="meter-label">
        <span>
          <Icon size={15} />
          {category.label}
        </span>
        <strong>{formatRating(score)}</strong>
      </div>
      <div className="meter-track">
        <span style={{ width }} />
      </div>
    </div>
  );
}

function ReviewCard({ review, helpfulVotes, onHelpful }) {
  return (
    <article className="review-card">
      <div className="review-top">
        <RatingStars rating={review.overall} />
        <strong>{formatRating(review.overall)}</strong>
      </div>
      <h4>{review.title}</h4>
      <p>{review.body}</p>
      {(review.pros || review.cons) && (
        <div className="pros-cons">
          {review.pros && <span>Pros: {review.pros}</span>}
          {review.cons && <span>Cons: {review.cons}</span>}
        </div>
      )}
      {review.tags?.length ? (
        <div className="card-tags">
          {review.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      ) : null}
      <div className="review-meta">
        <span>{review.term}</span>
        <span>{review.roomType}</span>
        <span>{review.author}</span>
        {review.wouldLiveAgain && (
          <span className="again">
            <CheckCircle2 size={14} />
            Would live again
          </span>
        )}
      </div>
      <div className="review-actions">
        <button type="button" onClick={onHelpful}>
          <ThumbsUp size={15} />
          Helpful {helpfulVotes}
        </button>
        <button type="button">
          <Flag size={15} />
          Flag
        </button>
      </div>
    </article>
  );
}

function RatingStars({ rating }) {
  return (
    <span className="stars" aria-label={`${formatRating(rating)} out of 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star key={index} size={15} fill={rating != null && index + 1 <= Math.round(rating) ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

function ReviewForm({ dorm, draft, onChange, onSubmit }) {
  return (
    <form className="review-form" onSubmit={onSubmit}>
      <div className="section-title">
        <h3>Rate {dorm.name}</h3>
      </div>
      <div className="form-grid">
        <label>
          <span>Review title</span>
          <input value={draft.title} onChange={(event) => onChange("title", event.target.value)} required />
        </label>
        <label>
          <span>Room type</span>
          <select value={draft.roomType} onChange={(event) => onChange("roomType", event.target.value)} required>
            {dorm.roomTypes.map((roomType) => (
              <option key={roomType}>{roomType}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Term</span>
          <input value={draft.term} onChange={(event) => onChange("term", event.target.value)} />
        </label>
        <label>
          <span>Overall</span>
          <input type="number" min="0" max="5" step="0.1" value={draft.overall} onChange={(event) => onChange("overall", event.target.value)} />
        </label>
      </div>
      <div className="slider-grid">
        {CATEGORIES.map(({ key, label }) => (
          <label className="range-field" key={key}>
            <span>
              {label}
              <strong>{Number(draft[key]).toFixed(1)}</strong>
            </span>
            <input type="range" min="0" max="5" step="0.1" value={draft[key]} onChange={(event) => onChange(key, event.target.value)} />
          </label>
        ))}
      </div>
      <label className="textarea-field">
        <span>Review</span>
        <textarea value={draft.body} onChange={(event) => onChange("body", event.target.value)} required />
      </label>
      <div className="form-grid">
        <label>
          <span>Pros</span>
          <input value={draft.pros} onChange={(event) => onChange("pros", event.target.value)} />
        </label>
        <label>
          <span>Cons</span>
          <input value={draft.cons} onChange={(event) => onChange("cons", event.target.value)} />
        </label>
        <label>
          <span>Tags</span>
          <input value={draft.tags} onChange={(event) => onChange("tags", event.target.value)} placeholder="social, clean, loud" />
        </label>
        <label>
          <span>School email</span>
          <input value={draft.residentEmail} onChange={(event) => onChange("residentEmail", event.target.value)} placeholder="optional" />
        </label>
      </div>
      <div className="form-actions">
        <label className="checkbox-field">
          <input type="checkbox" checked={draft.wouldLiveAgain} onChange={(event) => onChange("wouldLiveAgain", event.target.checked)} />
          <span>Would live here again</span>
        </label>
        <button className="primary-button" type="submit">
          <Send size={17} />
          Post review
        </button>
      </div>
    </form>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function FormField({ label, value, onChange, required = false }) {
  return (
    <label>
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </label>
  );
}

export default App;

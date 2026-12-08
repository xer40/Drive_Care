/**
 * Maintenance and diagnostics page: tabs for an overview, the service records table, an add/edit
 * record form, a costs donut chart and the AI diagnostics chat.
 *
 * **Module name:** client/maint&diag  
 * **Programmer(s):** Kevin Aguilar, Daniel Ray, Shafayat Ahmed Khan Chowdhury, Sopnel Saha  
 * **Date:** 2026-10-12 (last updated 2026-12-07)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Maintenance()`: loads the user's vehicles, then the selected vehicle's records and summaries.
 * - `saveRecord(recordData)`: POSTs a new record or PATCHes the one being edited, then refreshes.
 * - `editRecord(record)`, `deleteRecord(id)`, `cancelRecord()`: record table actions.
 * - `handleScanFile(event)`: sends a chosen PDF or photo of a mechanic's report to the AI scanner and opens
 *   the review list; `saveScannedRecords(event)` saves every reviewed service as its own record in one
 *   request.
 * - `openDiagnostics(question)`: switches to the AI tab with an optional starting question.
 * - `toPageRecord(record)` / `toApiRecord(record)`: convert between the API's field names and the
 *   page's.
 * - `donutBackground(costByCategory)` -> CSS conic-gradient string for the costs chart.
 *
 * **Important data structures:**
 *
 * `records` array; `yearSummary` and `costSummary` objects from `/maintenance/summary`; `dataVersion`
 * counter used to trigger reloads; `scanDraft` `{ date, mileage, location, feesAndTax, services }` for a
 * scanned report under review.
 *
 * **Algorithm / design choice:**
 *
 * Adapter: `toPageRecord`/`toApiRecord` translate record shapes so the page and API can name fields
 * differently. The donut chart is drawn with a CSS conic-gradient (cumulative percentages) instead of
 * a chart library, to avoid an extra dependency.
 *
 * @module client/maint&diag
 * @author Kevin Aguilar, Daniel Ray, Shafayat Ahmed Khan Chowdhury, Sopnel Saha
 * @since 2026-10-12 (last updated 2026-12-07)
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./maint&diag.css";
import { authFetch } from "./auth.js";
import { formatResetTime, useSubscription } from "./subscriptionContext.js";
import DiagnosticsChat from "./DiagnosticsChat.jsx";
import { VehiclePhoto, ChangePhotoButton } from "./VehiclePhoto.jsx";
import VehicleOptionsMenu from "./Components/VehicleOptionsMenu.jsx";
import { withPrimary } from "./vehicleOrder.js";

// The API stores a record as { service_type, service_date, service_location, category, category_icon, ... }.
// The page's tables and form use shorter names, so records are converted on the way in and out
const toPageRecord = (record) => ({
  id: record.id,
  service: record.service_type,
  date: record.service_date,
  mileage: record.mileage,
  cost: record.cost,
  location: record.service_location,
  category: record.category,
  icon: record.category_icon,
});

const toApiRecord = (record) => ({
  service_type: record.service,
  service_date: record.date,
  mileage: record.mileage,
  cost: record.cost,
  service_location: record.location,
});

// "Sep 15, 2026" from a 'YYYY-MM-DD' date
const formatDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// Shown while a car's records load (one shared empty list, so effects that watch the records don't rerun)
const NO_RECORDS = [];

const formatMoney = (amount) =>
  `$${Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

// File types the service report scanner accepts. Some browsers leave HEIC photos without a type,
// so the type is worked out from the file name when that happens
const SCAN_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const SCAN_MAX_BYTES = 10 * 1024 * 1024;
const scanFileType = (file) =>
  file.type || { pdf: "application/pdf", heic: "image/heic", heif: "image/heif" }[file.name.split(".").pop().toLowerCase()] || "";

// Rows in the scan review list need stable keys, because rows can be removed and added
let nextScanRowKey = 0;
const scanRow = (service = "", cost = "", category = null, icon = null) =>
  ({ key: nextScanRowKey++, service, cost, category, icon, detectedAs: service });

// Colours for the costs chart (the legend dots use the matching CSS classes)
const CATEGORY_STYLE = {
  Tires: { color: "#3b82f6", dot: "tires" },
  Brakes: { color: "#fb923c", dot: "brakes" },
  "Oil & Fluids": { color: "#22c55e", dot: "fluids" },
  Filters: { color: "#8b5cf6", dot: "filters" },
  Engine: { color: "#ef4444", dot: "engine" },
  Electrical: { color: "#eab308", dot: "electrical" },
  Other: { color: "#94a3b8", dot: "other" },
};
// Reusable maintenance service information for the Learn More modal
const SERVICE_INFO = {
  oil: {
    title: "🛢️ Oil Change",
    description:
      "An oil change replaces old engine oil with fresh oil to keep your engine properly lubricated.",
    importance:
      "Regular oil changes help reduce engine wear, prevent overheating, and maintain performance.",
    warnings: [
      "Oil change reminder appears.",
      "Low engine oil level.",
      "Unusual engine noises.",
    ],
    interval:
      "Follow your vehicle manufacturer's maintenance schedule. Intervals vary depending on the vehicle, oil type, and driving conditions.",
  },

  tires: {
    title: "🛞 Tire Rotation",
    description:
      "Tire rotation involves moving your tires to different positions on your vehicle to promote more even wear.",
    importance:
      "Regular tire rotations help extend tire life, maintain balanced handling, and reduce uneven wear.",
    warnings: [
      "Uneven tire tread wear.",
      "Noticeable vibration while driving.",
      "One set of tires wearing faster than the others.",
    ],
    interval:
      "Many vehicles recommend rotating tires approximately every 5,000–8,000 miles. Always follow your vehicle manufacturer's recommendations.",
  },

  brakes: {
    title: "🔧 Brake Inspection",
    description:
      "A brake inspection involves checking your vehicle's braking system, including brake pads, rotors, calipers, and brake fluid.",
    importance:
      "Regular brake inspections help identify worn or damaged components and maintain safe braking performance.",
    warnings: [
      "Squeaking, squealing, or grinding when braking.",
      "Vibration when pressing the brake pedal.",
      "Reduced braking performance.",
      "Brake warning light appears on the dashboard.",
    ],
    interval:
      "Brake inspection intervals vary by vehicle and driving conditions. Many vehicles benefit from brake inspections during regular tire rotations or scheduled maintenance. Always follow your manufacturer's recommendations.",
  },
};
// Builds the donut's conic-gradient from the summary's cost_by_category. Grey ring when there's nothing to show
const donutBackground = (costByCategory = []) => {
  const used = costByCategory.filter((c) => c.total > 0);
  const total = used.reduce((sum, c) => sum + Number(c.total), 0);
  if (total === 0) return "#e2e8f0";

  let start = 0;
  const slices = used.map((c) => {
    const end = start + (c.total / total) * 100;
    const slice = `${CATEGORY_STYLE[c.category]?.color || "#94a3b8"} ${start}% ${end}%`;
    start = end;
    return slice;
  });
  return `conic-gradient(${slices.join(", ")})`;
};

function Maintenance() {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedServiceInfo, setSelectedServiceInfo] = useState(null);
  const [showFilter, setShowFilter] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const location = useLocation();
  const navigate = useNavigate();
  const { subscription, openUpgradeModal } = useSubscription();

  // The logged-in user's vehicles from the database, and which one is selected
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [vehiclesLoaded, setVehiclesLoaded] = useState(false);
  const [highlightedRecordId, setHighlightedRecordId] = useState(null);
  const handledNonceRef = useRef(null);

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === selectedVehicleId);
  const vehicleName = selectedVehicle
    ? `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`
    : "";

  // Quick Diagnostics card: what the user typed, and the question handed to the full chat.
  // chatSession changes every time the card sends a question, which starts a fresh conversation
  const [quickMessage, setQuickMessage] = useState("");
  const [chatQuestion, setChatQuestion] = useState("");
  const [chatSession, setChatSession] = useState(0);
  const chatRef = useRef(null);

  const openDiagnostics = useCallback((question = "") => {
    setChatQuestion(question.trim());
    setChatSession((session) => session + 1);
    setActiveTab("diagnostics");
    setQuickMessage("");
    // Wait for the chat to appear, then scroll to it
    setTimeout(() => chatRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }, []);

  // A question or navigation state from Homepage or Topbar search arrives via location.state.
  // Handoff runs once vehicles have loaded so opening diagnostics or selecting a car doesn't fire twice
  const initialStateRef = useRef(location.state);

  useEffect(() => {
    const { vehicleId } = initialStateRef.current || {};

    authFetch("/api/vehicles")
      .then((data) => {
        setVehicles(data.vehicles);

        const savedVehicleId = Number(
          sessionStorage.getItem("selectedVehicleId")
        );

        const preferredVehicle =
          data.vehicles.find((vehicle) => vehicle.id === vehicleId) ||
          data.vehicles.find((vehicle) => vehicle.id === savedVehicleId);

        setSelectedVehicleId(
          preferredVehicle?.id ?? data.vehicles[0]?.id ?? null
        );
      })
      .catch((err) => console.error("Could not load vehicles:", err.message))
      .finally(() => {
        setVehiclesLoaded(true);
      });
  }, []);

  // After deleting a car, switch to the next one (its records were deleted with it on the server)
  const handleVehicleDeleted = (vehicleId) => {
    const left = vehicles.filter((v) => v.id !== vehicleId);
    // If the primary car was deleted, the next car (as the server orders them) becomes primary
    const remaining = left[0]?.is_primary ? left : withPrimary(left);
    setVehicles(remaining);
    setSelectedVehicleId(remaining[0]?.id ?? null);
    if (remaining.length === 0) sessionStorage.removeItem("selectedVehicleId");
  };

  // Remember the selected vehicle after refreshing
  useEffect(() => {
    if (selectedVehicleId !== null) {
      sessionStorage.setItem(
        "selectedVehicleId",
        String(selectedVehicleId)
      );
    }
  }, [selectedVehicleId]);

  useEffect(() => {
    if (!vehiclesLoaded || !location.state) return;
    const { diagnoseQuestion, vehicleId, tab, highlightRecordId, searchNonce } = location.state;
    if (searchNonce != null && handledNonceRef.current === searchNonce) return;

    const timer = window.setTimeout(() => {
      if (searchNonce != null) handledNonceRef.current = searchNonce;
      if (vehicleId != null && vehicles.some((v) => v.id === vehicleId)) {
        setSelectedVehicleId(vehicleId);
      }
      if (diagnoseQuestion) {
        openDiagnostics(diagnoseQuestion);
      } else if (tab === "diagnostics") {
        openDiagnostics();
      } else if (tab && ["overview", "records", "add"].includes(tab)) {
        setActiveTab(tab);
      }
      if (highlightRecordId != null) {
        setHighlightedRecordId(highlightRecordId);
      }
      navigate(".", { replace: true, state: null });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [location.state, vehiclesLoaded, vehicles, navigate, openDiagnostics]);

  // Yearly maintenance statistics and all-time expense breakdown use this period
  const costPeriod = "all";
  const [savingRecord, setSavingRecord] = useState(false);
  // Bumped after a save or delete so everything below reloads
  const [dataVersion, setDataVersion] = useState(0);
  // Which car (and version) the records on screen belong to; anything else means they're still loading
  const [recordsLoadedFor, setRecordsLoadedFor] = useState(null);
  const recordsLoading = Boolean(selectedVehicleId) && recordsLoadedFor !== `${selectedVehicleId}-${dataVersion}`;

  // Maintenance records and summaries for the selected car, from the database. Each is saved with the car (and
  // version) it was loaded for, so after switching cars the old car's numbers never show while the new ones load
  const loadKey = `${selectedVehicleId}-${dataVersion}`;
  const costKey = `${loadKey}-${costPeriod}`;
  const [loadedRecords, setLoadedRecords] = useState({ key: null, list: [] });
  const [loadedYearSummary, setLoadedYearSummary] = useState({ key: null, data: null });
  const [loadedCostSummary, setLoadedCostSummary] = useState({ key: null, data: null });
  const records = loadedRecords.key === loadKey ? loadedRecords.list : NO_RECORDS;
  const yearSummary = loadedYearSummary.key === loadKey ? loadedYearSummary.data : null;
  const costSummary = loadedCostSummary.key === costKey ? loadedCostSummary.data : null;

  const filteredRecords = records.filter((record) =>
    selectedCategory === "all" ||
    (record.category || "Other") === selectedCategory
  );

  useEffect(() => {
    if (!highlightedRecordId || activeTab !== "records") return;
    const row = document.querySelector(`[data-record-id="${highlightedRecordId}"]`);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedRecordId, activeTab, records]);
  // Load the selected car's maintenance records and yearly summary
  useEffect(() => {
    if (!selectedVehicleId) return;

    // Prevent outdated API responses from updating the selected vehicle's data
    let cancelled = false;
    const key = `${selectedVehicleId}-${dataVersion}`;

    authFetch(`/api/vehicles/${selectedVehicleId}/maintenance`)
      .then((data) => {
        if (!cancelled) {
          setLoadedRecords({ key, list: data.records.map(toPageRecord) });
        }
      })
      .catch((err) => {
        console.error("Could not load maintenance records:", err.message);
      })
      .finally(() => {
        if (!cancelled) {
          setRecordsLoadedFor(key);
        }
      });

    authFetch(`/api/vehicles/${selectedVehicleId}/maintenance/summary?period=year`)
      .then((data) => {
        if (!cancelled) setLoadedYearSummary({ key, data });
      })
      .catch((err) => {
        console.error("Could not load maintenance summary:", err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedVehicleId, dataVersion]);

  // Load the selected vehicle's all-time maintenance expenses
  useEffect(() => {
    if (!selectedVehicleId) return;

    let cancelled = false;
    const key = `${selectedVehicleId}-${dataVersion}-${costPeriod}`;

    authFetch(`/api/vehicles/${selectedVehicleId}/maintenance/summary?period=${costPeriod}`)
      .then((data) => {
        if (!cancelled) setLoadedCostSummary({ key, data });
      })
      .catch((err) => {
        console.error("Could not load maintenance costs:", err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedVehicleId, costPeriod, dataVersion]);

  // After a save or delete: reload the records and numbers, and the car itself, because logging a higher
  // mileage raises the car's current mileage on the server
  const refreshAfterChange = () => {
    setDataVersion((version) => version + 1);
    authFetch(`/api/vehicles/${selectedVehicleId}`)
      .then((data) => setVehicles((prev) => prev.map((v) => (v.id === data.vehicle.id ? data.vehicle : v))))
      .catch(() => { });
  };

  const emptyRecord = {
    service: "",
    date: "",
    mileage: "",
    cost: "",
    location: "",
  };

  const [newRecord, setNewRecord] = useState(emptyRecord);
  const [editingRecordId, setEditingRecordId] = useState(null);

  const handleChange = (e) => {
    setNewRecord({
      ...newRecord,
      [e.target.name]: e.target.value,
    });
  };

  const addRecord = (e) => {
    e.preventDefault();

    const recordData = {
      ...newRecord,
      service: newRecord.service.trim(),
      location: newRecord.location.trim(),
      mileage: Number(newRecord.mileage),
      cost: Number(newRecord.cost),
    };

    if (
      !recordData.service ||
      !recordData.date ||
      !recordData.location ||
      newRecord.mileage === "" ||
      newRecord.cost === "" ||
      !Number.isFinite(recordData.mileage) ||
      !Number.isFinite(recordData.cost) ||
      recordData.mileage < 0 ||
      recordData.cost < 0
    ) {
      alert("Please complete all fields with valid information.");
      return;
    }

    if (!selectedVehicleId) {
      alert("Add a vehicle first, then you can log its maintenance.");
      return;
    }

    saveRecord(recordData);
  };

  // Saves a new record (POST) or changes to an existing one (PATCH), then goes back to the records list
  const saveRecord = async (recordData) => {
    setSavingRecord(true);
    try {
      if (editingRecordId !== null) {
        await authFetch(`/api/maintenance/${editingRecordId}`, { method: "PATCH", body: toApiRecord(recordData) });
      } else {
        await authFetch(`/api/vehicles/${selectedVehicleId}/maintenance`, { method: "POST", body: toApiRecord(recordData) });
      }
      refreshAfterChange();

      setNewRecord({ ...emptyRecord });
      setEditingRecordId(null);
      setActiveTab("records");
    } catch (err) {
      alert(`Could not save the record: ${err.message === "Failed to fetch" ? "can't reach the server" : err.message}`);
    } finally {
      setSavingRecord(false);
    }
  };

  const editRecord = (record) => {
    setNewRecord({
      service: record.service,
      date: record.date,
      mileage: String(record.mileage),
      cost: String(record.cost),
      location: record.location || "",
    });

    setEditingRecordId(record.id);
    setActiveTab("add");
  };

  const deleteRecord = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this maintenance record?"
    );

    if (!confirmed) return;

    try {
      await authFetch(`/api/maintenance/${id}`, { method: "DELETE" });
      refreshAfterChange();
    } catch (err) {
      alert(`Could not delete the record: ${err.message}`);
    }
  };

  const cancelRecord = () => {
    setNewRecord({ ...emptyRecord });
    setEditingRecordId(null);
    setActiveTab("records");
  };

// ---------- Scanning a mechanic's report ----------
// The AI reads the file and returns a draft; nothing is saved until the user reviews it and clicks Save.
// scanDraft is { date, mileage, location, feesAndTax, services: [scanRow, ...] }
const [scanning, setScanning] = useState(false);
const [scanError, setScanError] = useState("");
const [scanDraft, setScanDraft] = useState(null);
const [savingScan, setSavingScan] = useState(false);
const scanInputRef = useRef(null);

const handleScanFile = async (e) => {
  const file = e.target.files?.[0];
  e.target.value = ""; // so choosing the same file again still triggers a scan
  if (!file) return;

  const type = scanFileType(file);
  if (!SCAN_TYPES.includes(type)) return setScanError("Please choose a PDF or a photo (JPG, PNG, WEBP or HEIC).");
  if (file.size > SCAN_MAX_BYTES) return setScanError("Files must be 10 MB or smaller.");
  if (!selectedVehicleId) return setScanError("Add a vehicle first, then you can scan its service reports.");

  setScanError("");
  setScanning(true);
  try {
    const body = file.type ? file : new Blob([file], { type });
    const { draft } = await authFetch(`/api/vehicles/${selectedVehicleId}/maintenance/scan`, { method: "POST", body });
    setScanDraft({
      date: draft.service_date || "",
      mileage: draft.mileage === null ? "" : String(draft.mileage),
      location: draft.service_location || "",
      feesAndTax: draft.fees_and_tax,
      services: draft.services.map((s) =>
        scanRow(s.service_type, s.cost === null ? "" : String(s.cost), s.category, s.category_icon)
      ),
    });
  } catch (err) {
    setScanError(err.message === "Failed to fetch" ? "Can't reach the server." : err.message);
  } finally {
    setScanning(false);
  }
};

const updateScanDraft = (e) => setScanDraft({ ...scanDraft, [e.target.name]: e.target.value });

const updateScanService = (key, field, value) =>
  setScanDraft({ ...scanDraft, services: scanDraft.services.map((s) => (s.key === key ? { ...s, [field]: value } : s)) });

const removeScanService = (key) =>
  setScanDraft({ ...scanDraft, services: scanDraft.services.filter((s) => s.key !== key) });

const addScanService = () => setScanDraft({ ...scanDraft, services: [...scanDraft.services, scanRow()] });

const cancelScan = () => {
  setScanDraft(null);
  setScanError("");
};

// Saves every service as its own record (same date, mileage and shop), all in one request
const saveScannedRecords = async (e) => {
  e.preventDefault();
  const { date, mileage, location, services } = scanDraft;
  const isAmount = (value) => value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;

  if (services.length === 0) return setScanError("There are no services left to save.");
  if (!date || !location.trim() || !isAmount(mileage) || services.some((s) => !s.service.trim() || !isAmount(s.cost))) {
    return setScanError("Please fill in every field. Anything the AI couldn't read is left empty for you.");
  }

  setScanError("");
  setSavingScan(true);
  try {
    await authFetch(`/api/vehicles/${selectedVehicleId}/maintenance/batch`, {
      method: "POST",
      body: {
        records: services.map((s) => ({
          service_type: s.service.trim(),
          service_date: date,
          mileage: Number(mileage),
          cost: Number(s.cost),
          service_location: location.trim(),
        })),
      },
    });
    refreshAfterChange();
    setScanDraft(null);
    setActiveTab("records");
  } catch (err) {
    setScanError(`Could not save the records: ${err.message === "Failed to fetch" ? "can't reach the server" : err.message}`);
  } finally {
    setSavingScan(false);
  }
};

  return (
    <div className="maintenance-page">

      {/* ===================================
          PAGE HEADER
      =================================== */}

      <div className="maintenance-header">

        <div className="maintenance-header-text">
          <h1>Maintenance & Diagnostics</h1>

          <p>
            Track your maintenance history, manage expenses,
            and diagnose issues with AI.
          </p>
        </div>

        {/* Vehicle Selector */}
        <div className="maintenance-vehicle-selector">
          <select
            value={selectedVehicleId ?? ""}
            onChange={(e) => {
              setSelectedVehicleId(Number(e.target.value));
              setNewRecord({ ...emptyRecord });
              setEditingRecordId(null);
              setHighlightedRecordId(null);
              setQuickMessage("");
              setChatQuestion("");
            }}
            disabled={vehicles.length === 0 || savingRecord}
          >
            {vehicles.length === 0 && <option value="">No vehicles added yet</option>}
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.year} {vehicle.make} {vehicle.model}
              </option>
            ))}
          </select>
        </div>

      </div>

      {/* ===================================
          MAINTENANCE NAVIGATION TABS
      =================================== */}

      <div className="maintenance-tabs">

        <button
          type="button"
          className={activeTab === "overview" ? "active" : ""}
          onClick={() => setActiveTab("overview")}
        >
          Overview
        </button>

        <button
          type="button"
          className={activeTab === "records" ? "active" : ""}
          onClick={() => setActiveTab("records")}
        >
          Maintenance Records
        </button>

        <button
          type="button"
          className={activeTab === "add" ? "active" : ""}
          onClick={() => setActiveTab("add")}
        >
          Add Record
        </button>

        <button
          type="button"
          className={activeTab === "diagnostics" ? "active" : ""}
          onClick={() => openDiagnostics()}
        >
          Diagnose Issue
        </button>

      </div>

      {/* ===================================
          AI DIAGNOSTICS CHAT
          Opens from the "Diagnose Issue" tab or the Quick Diagnostics card
      =================================== */}

      {activeTab === "diagnostics" && (
        <section ref={chatRef} className="diagnostics-chat-section">
          {/* key: a new car or a new quick question starts a fresh conversation */}
          <DiagnosticsChat
            key={`${selectedVehicleId ?? "none"}-${chatSession}`}
            vehicleId={selectedVehicleId}
            vehicleName={vehicleName}
            initialMessage={chatQuestion}
          />
        </section>
      )}

      {activeTab === "overview" && (
        <>
          {/* ===================================
          MAINTENANCE DASHBOARD
      =================================== */}

          <div className="maintenance-dashboard">

            {/* ===================================
            CARD 1: VEHICLE OVERVIEW
        =================================== */}

            <div className="vehicle-overview-card">

              {/* Vehicle Image */}
              <div className="vehicle-image">
                {/* The selected car's photo; the stock picture is only shown when no car has been added */}
                <VehiclePhoto
                  vehicle={selectedVehicle}
                  width={800}
                  height={360}
                  fallback={selectedVehicle ? undefined : "https://images.unsplash.com/photo-1493238792000-8113da705763"}
                />
                {selectedVehicle && (
                  <ChangePhotoButton
                    vehicle={selectedVehicle}
                    onUpdated={(updated) =>
                      setVehicles((prev) => prev.map((v) => (v.id === updated.id ? updated : v)))
                    }
                  />
                )}
              </div>

              {/* Vehicle Information */}
              <div className="vehicle-overview-info">

                <div className="vehicle-overview-heading">
                  <h2>{vehicleName || "No Vehicle Selected"}</h2>
                  {selectedVehicle && (
                    <div className="vehicle-overview-heading-right">
                      <span className="vehicle-status">Active</span>
                      <VehicleOptionsMenu
                        vehicle={selectedVehicle}
                        onUpdated={(updated) => setVehicles((prev) => prev.map((v) => (v.id === updated.id ? updated : v)))}
                        onDeleted={handleVehicleDeleted}
                        onMadePrimary={(vehicleId) => setVehicles((prev) => withPrimary(prev, vehicleId))}
                        showPhotoOption={false}
                      />
                    </div>
                  )}
                </div>

                <p className="vehicle-trim">
                  {selectedVehicle?.trim || "Vehicle Overview"}
                </p>

                <div className="vehicle-overview-details">

                  <div>
                    <span>Current Mileage</span>
                    <strong>
                      {selectedVehicle?.current_mileage != null
                        ? `${Number(selectedVehicle.current_mileage).toLocaleString()} mi`
                        : "Not set"}
                    </strong>
                  </div>

                  <div>
                    <span>Last Service</span>
                    <strong>
                      {yearSummary?.last_service ? formatDate(yearSummary.last_service.service_date) : "None yet"}
                    </strong>
                  </div>

                </div>

              </div>

            </div>
            {/* ===================================
            CARD 2: QUICK DIAGNOSTICS
        =================================== */}

            <div className="quick-diagnostics-card">

              <div className="quick-diagnostics-header">
                <h2>Quick Diagnostics</h2>
                <span className={`quick-quota-pill ${subscription.is_pro ? "pro" : subscription.limit_reached ? "limit" : "trial"}`}>
                  {subscription.is_pro
                    ? "👑 Pro"
                    : subscription.weekly_limit_reached
                      ? `🔒 0/${subscription.weekly_limit ?? 10} wk`
                      : subscription.daily_limit_reached
                        ? `⏳ 0/${subscription.daily_limit ?? 3} today`
                        : `${subscription.daily_remaining ?? 3}/${subscription.daily_limit ?? 3} today · ${subscription.weekly_remaining ?? 10}/${subscription.weekly_limit ?? 10} wk`}
                </span>
              </div>

              <p className="quick-diagnostics-description">
                Experiencing an issue with your vehicle?
                Describe the symptoms and let AI help.
              </p>

              {!subscription.is_pro && subscription.daily_limit_reached && !subscription.weekly_limit_reached && (
                <p className="quick-diagnostics-limit-note">
                  ⏳ Daily limit of {subscription.daily_limit ?? 3} prompts reached. Resets{" "}
                  <strong>{formatResetTime(subscription.daily_resets_at)}</strong> ({subscription.weekly_remaining ?? 0}/{subscription.weekly_limit ?? 10} left this week).
                </p>
              )}

              {!subscription.is_pro && subscription.weekly_limit_reached && (
                <p className="quick-diagnostics-limit-note">
                  🔒 Weekly limit of {subscription.weekly_limit ?? 10} prompts reached. Resets{" "}
                  <strong>{formatResetTime(subscription.weekly_resets_at)}</strong>.
                </p>
              )}

              <textarea
                className="quick-diagnostics-input"
                placeholder="e.g., My car makes a squeaking noise when braking..."
                value={quickMessage}
                onChange={(e) => setQuickMessage(e.target.value)}
                disabled={!subscription.is_pro && subscription.limit_reached}
              />

              <div className="diagnostics-suggestions">
                <span>Common Issues</span>

                <div className="diagnostics-chips">
                  <button type="button" onClick={() => setQuickMessage("My engine is making an unusual noise")}>Engine Noise</button>
                  <button type="button" onClick={() => setQuickMessage("A warning light came on on my dashboard")}>Warning Light</button>
                  <button type="button" onClick={() => setQuickMessage("Something feels wrong when I brake")}>Braking Issues</button>
                  <button type="button" onClick={() => setQuickMessage("My car is slow to start or the battery seems weak")}>Battery</button>
                </div>
              </div>

              {!subscription.is_pro && subscription.limit_reached ? (
                <div className="quick-limit-actions">
                  <button
                    type="button"
                    className="diagnostics-analyze-button"
                    onClick={() => openDiagnostics()}
                  >
                    📜 View Chat History
                  </button>
                  <button
                    type="button"
                    className="diagnostics-analyze-button upgrade"
                    onClick={() => openUpgradeModal(subscription.weekly_limit_reached ? "quick-diagnostics-weekly" : "quick-diagnostics-daily")}
                  >
                    👑 Upgrade to Pro — $3.99/mo
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="diagnostics-analyze-button"
                  onClick={() => openDiagnostics(quickMessage)}
                >
                  ✨ Diagnose with AI
                </button>
              )}

            </div>

          </div>
          {/* END OF MAINTENANCE DASHBOARD */}

          {/* ===================================
          MAINTENANCE STATISTICS
      =================================== */}

          <div className="maintenance-stats">

            {/* CARD 1: TOTAL RECORDS */}
            <div className="maintenance-stat-card">

              <div className="stat-icon stat-icon-blue">
                📄
              </div>

              <div className="stat-info">
                <h3>{yearSummary?.total_records ?? 0}</h3>
                <p>Total Records</p>
              </div>

            </div>

            {/* CARD 2: TOTAL SPENT */}
            <div className="maintenance-stat-card">

              <div className="stat-icon stat-icon-blue">
                💲
              </div>

              <div className="stat-info">
                <h3>{formatMoney(yearSummary?.total_spent)}</h3>
                <p>Total Spent (This Year)</p>
              </div>

            </div>

            {/* CARD 3: LAST SERVICES */}
            <div className="maintenance-stat-card">

              <div className="stat-icon stat-icon-blue">
                📅
              </div>

              <div className="stat-info">
                <h3>
                  {yearSummary?.last_service?.service_date
                    ? formatDate(yearSummary.last_service.service_date)
                    : "None yet"}
                </h3>
                <p>Last Service</p>
              </div>

            </div>

            {/* CARD 4: AVERAGE SERVICE COST */}
            <div className="maintenance-stat-card">

              <div className="stat-icon stat-icon-green">
                💰
              </div>

              <div className="stat-info">
                <h3>
                  {formatMoney(
                    yearSummary?.records_in_period > 0
                      ? Number(yearSummary.total_spent || 0) /
                      Number(yearSummary.records_in_period)
                      : 0
                  )}
                </h3>

                <p>Average Service Cost (This Year)</p>
              </div>

            </div>

          </div>

          {/* ===================================
    MAINTENANCE HISTORY TABLE
=================================== */}
          <div className="maintenance-bottom-grid">
            <section className="maintenance-history-section">

              {/* Header */}
              <div className="history-header">

                <h2>Maintenance History</h2>

                <button
                  type="button"
                  className="history-filter-button"
                  onClick={() => setShowFilter((prev) => !prev)}
                  aria-expanded={showFilter}
                >
                  {showFilter ? "Close Filter" : "⚲ Filter"}
                </button>

              </div>

              {showFilter && (
                <div style={{ marginBottom: "16px" }}>
                  <select
                    aria-label="Filter by service category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                    <option value="all">All Services</option>
                    <option value="Tires">Tires</option>
                    <option value="Brakes">Brakes</option>
                    <option value="Oil & Fluids">Oil & Fluids</option>
                    <option value="Filters">Filters</option>
                    <option value="Engine">Engine</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              )}

              {/* Table */}
              <div className="history-table-wrapper">

                <table className="history-table">

                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Date</th>
                      <th>Mileage</th>
                      <th>Cost</th>
                      <th>Location</th>

                    </tr>
                  </thead>

                  <tbody>

                    {filteredRecords.map((record) => (

                      <tr key={record.id}>

                        {/* Service */}
                        <td>
                          <div className="history-service">

                            <span className="history-service-icon">
                              {record.icon || "🔧"}
                            </span>

                            <div className="history-service-info">
                              <strong>{record.service}</strong>
                              <span>{record.category || "General Maintenance"}</span>
                            </div>

                          </div>
                        </td>

                        {/* Date */}
                        <td>
                          {new Date(`${record.date}T00:00:00`).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            }
                          )}
                        </td>

                        {/* Mileage */}
                        <td>
                          {Number(record.mileage).toLocaleString()} mi
                        </td>

                        {/* Cost */}
                        <td className="history-cost">
                          ${Number(record.cost).toFixed(2)}
                        </td>

                        {/* Location */}
                        <td>{record.location || "Not specified"}</td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            </section>
            {/* ===================================
    RIGHT COLUMN: MAINTENANCE SIDEBAR
=================================== */}

            <div className="maintenance-right-column">

              {/* ===================================
      MAINTENANCE COSTS
  =================================== */}

              <div className="maintenance-costs-card">

                <div className="costs-content">

                  {/* DONUT CHART (slices sized by how much was spent in each category) */}
                  <div className="costs-donut" style={{ background: donutBackground(costSummary?.cost_by_category) }}>

                    <div className="costs-donut-center">
                      <strong>{formatMoney(costSummary?.total_spent)}</strong>
                      <span>Total</span>
                    </div>

                  </div>

                  {/* COST BREAKDOWN (only categories with spending in this period) */}
                  <div className="costs-legend">

                    {(costSummary?.cost_by_category || []).filter((c) => c.total > 0).map((c) => (
                      <div className="costs-legend-item" key={c.category}>
                        <span className={`legend-dot ${CATEGORY_STYLE[c.category]?.dot || "other"}`}></span>
                        <span className="legend-name">{c.category}</span>
                        <strong>{formatMoney(c.total)}</strong>
                        <span className="legend-percent">{c.percent}%</span>
                      </div>
                    ))}

                    {!(costSummary?.total_spent > 0) && (
                      <p className="costs-empty">No maintenance costs in this period.</p>
                    )}

                  </div>

                </div>

              </div>

              {/* ===================================
      COMMON SERVICES
  =================================== */}

              <div className="common-services-card">

                <div className="common-services-header">
                  <h2>Common Services for Your Vehicle</h2>

                </div>

                <div className="common-service-item">

                  <span className="common-service-icon oil-icon">🛢️</span>

                  <div className="common-service-info">
                    <strong>Oil Change</strong>
                    <span>Every 5,000 – 7,500 mi</span>
                  </div>

                  <button
                    type="button"
                    className="common-learn-button"
                    onClick={() => setSelectedServiceInfo("oil")}
                  >
                    Learn More
                  </button>

                </div>

                <div className="common-service-item">

                  <span className="common-service-icon tire-icon">🛞</span>

                  <div className="common-service-info">
                    <strong>Tire Rotation</strong>
                    <span>Every 5,000 – 8,000 mi</span>
                  </div>

                  <button
                    type="button"
                    className="common-learn-button"
                    onClick={() => setSelectedServiceInfo("tires")}
                  >
                    Learn More
                  </button>

                </div>

                <div className="common-service-item">

                  <span className="common-service-icon brake-icon">🔧</span>

                  <div className="common-service-info">
                    <strong>Brake Inspection</strong>
                    <span>Every 10,000 – 15,000 mi</span>
                  </div>

                  <button
                    type="button"
                    className="common-learn-button"
                    onClick={() => setSelectedServiceInfo("brakes")}
                  >
                    Learn More
                  </button>

                </div>

              </div>

            </div>

          </div> {/* END OF MAINTENANCE BOTTOM GRID */}

        </>
      )}

      {/* ===================================
    ADD / EDIT MAINTENANCE RECORD
=================================== */}

      {activeTab === "add" && (
        <div className="add-record-page">

          <div className="add-record-header">
            <h2>
              {editingRecordId !== null
                ? "Edit Maintenance Record"
                : "Add Maintenance Record"}
            </h2>

            <p>
              Enter your vehicle's maintenance information below.
            </p>
          </div>

              {/* Scan a mechanic's report: AI fills in a record for each service, for the user to review */}
              {editingRecordId === null && !scanDraft && (
                <>
                  <div className="scan-report-card">
                    <div className="scan-report-text">
                      <h3>📄 Scan a service report</h3>
                      <p>
                        Upload a PDF or photo of a mechanic's invoice. AI reads it and fills in a separate record for
                        each service, so each one is filed under its own category.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="scan-report-button"
                      onClick={() => scanInputRef.current?.click()}
                      disabled={scanning}
                    >
                      {scanning ? "Reading report..." : "Upload PDF or Photo"}
                    </button>

                    <input
                      ref={scanInputRef}
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                      onChange={handleScanFile}
                      hidden
                    />

                    {scanError && <p className="scan-error" role="alert">{scanError}</p>}
                  </div>

                  <div className="scan-divider"><span>or enter a record by hand</span></div>
                </>
              )}

              {scanDraft ? (
                <form className="add-record-card scan-review" onSubmit={saveScannedRecords}>

                  <div className="scan-review-top">
                    <h3>Review what the AI found</h3>
                    <p>
                      Check each service against your report and fix anything that's off. Each one is saved as its own
                      record{vehicleName ? ` for your ${vehicleName}` : ""}.
                    </p>
                  </div>

                  <div className="add-record-form">
                    <div className="add-record-field">
                      <label htmlFor="scan-date">Service Date</label>
                      <input id="scan-date" type="date" name="date" value={scanDraft.date} onChange={updateScanDraft} />
                    </div>

                    <div className="add-record-field">
                      <label htmlFor="scan-mileage">Vehicle Mileage</label>
                      <input
                        id="scan-mileage"
                        type="number"
                        name="mileage"
                        placeholder="Not on the report, please enter it"
                        min="0"
                        step="1"
                        value={scanDraft.mileage}
                        onChange={updateScanDraft}
                      />
                    </div>

                    <div className="add-record-field add-record-full">
                      <label htmlFor="scan-location">Service Location</label>
                      <input
                        id="scan-location"
                        type="text"
                        name="location"
                        placeholder="e.g., Valvoline"
                        value={scanDraft.location}
                        onChange={updateScanDraft}
                      />
                    </div>
                  </div>

                  <div className="scan-services">
                    <div className="scan-services-header">
                      <span>Services ({scanDraft.services.length})</span>
                      <span>Cost ($)</span>
                    </div>

                    {scanDraft.services.map((row, index) => (
                      <div className="scan-service-row" key={row.key}>
                        {/* The category is shown for names the AI read; a renamed service is categorised when saved */}
                        <span
                          className="scan-service-icon"
                          title={row.service === row.detectedAs && row.category ? row.category : "Category is set when saved"}
                        >
                          {row.service === row.detectedAs && row.icon ? row.icon : "🔧"}
                        </span>

                        <input
                          type="text"
                          aria-label={`Service ${index + 1}`}
                          placeholder="e.g., Oil Change"
                          value={row.service}
                          onChange={(e) => updateScanService(row.key, "service", e.target.value)}
                        />

                        <input
                          type="number"
                          aria-label={`Cost of service ${index + 1}`}
                          placeholder="0.00"
                          min="0"
                          step="0.01"
                          value={row.cost}
                          onChange={(e) => updateScanService(row.key, "cost", e.target.value)}
                        />

                        <button
                          type="button"
                          className="scan-service-remove"
                          aria-label={`Remove service ${index + 1}`}
                          onClick={() => removeScanService(row.key)}
                        >
                          ✕
                        </button>
                      </div>
                    ))}

                    <button type="button" className="scan-add-service" onClick={addScanService}>
                      + Add another service
                    </button>
                  </div>

                  <div className="scan-total">
                    <span>Total</span>
                    <strong>
                      ${scanDraft.services
                        .reduce((total, s) => total + (Number(s.cost) || 0), 0)
                        .toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>
                  </div>

                  {scanDraft.feesAndTax !== 0 && (
                    <p className="scan-note">
                      {scanDraft.feesAndTax > 0
                        ? `Includes ${formatMoney(scanDraft.feesAndTax)} of tax and shop fees, split across the services by cost.`
                        : `Includes a ${formatMoney(-scanDraft.feesAndTax)} discount, split across the services by cost.`}
                    </p>
                  )}

                  {scanError && <p className="scan-error" role="alert">{scanError}</p>}

                  <div className="add-record-actions">
                    <button type="button" className="record-cancel-button" onClick={cancelScan}>
                      Cancel
                    </button>

                    <button type="submit" className="record-save-button" disabled={savingScan}>
                      {savingScan
                        ? "Saving..."
                        : `+ Save ${scanDraft.services.length} Record${scanDraft.services.length === 1 ? "" : "s"}`}
                    </button>
                  </div>

                </form>
              ) : (
          <div className="add-record-card">

            <form onSubmit={addRecord} className="add-record-form">

              <div className="add-record-field">
                <label htmlFor="record-service">Service Performed</label>
                <input
                  id="record-service"
                  type="text"
                  name="service"
                  placeholder="e.g., Oil Change"
                  value={newRecord.service}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="add-record-field">
                <label htmlFor="record-date">Service Date</label>
                <input
                  id="record-date"
                  type="date"
                  name="date"
                  value={newRecord.date}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="add-record-field">
                <label htmlFor="record-mileage">Vehicle Mileage</label>
                <input
                  id="record-mileage"
                  type="number"
                  name="mileage"
                  placeholder="e.g., 43000"
                  min="0"
                  step="1"
                  value={newRecord.mileage}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="add-record-field">
                <label htmlFor="record-cost">Total Cost ($)</label>
                <input
                  id="record-cost"
                  type="number"
                  name="cost"
                  placeholder="e.g., 89.99"
                  min="0"
                  step="0.01"
                  value={newRecord.cost}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="add-record-field add-record-full">
                <label htmlFor="record-location">Service Location</label>
                <input
                  id="record-location"
                  type="text"
                  name="location"
                  placeholder="e.g., Valvoline"
                  value={newRecord.location}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="add-record-actions">

                <button
                  type="button"
                  className="record-cancel-button"
                  onClick={cancelRecord}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="record-save-button"
                  disabled={savingRecord}
                >
                  {savingRecord
                    ? "Saving..."
                    : editingRecordId !== null
                      ? "Save Changes"
                      : "+ Save Record"}
                </button>

              </div>

            </form>

          </div>
          )}

        </div>
      )}

      {/* ===================================
    MAINTENANCE RECORDS TAB
=================================== */}

      {activeTab === "records" && (
        <div className="records-page">

          <div className="records-page-header">
            <div>
              <h2>Maintenance History</h2>
              <p>
                View and manage your vehicle's maintenance
                history, repairs, and expenses.
              </p>
            </div>

            <button
              type="button"
              className="records-add-button"
              onClick={() => setActiveTab("add")}
            >
              + Add Record
            </button>
          </div>

          <div className="records-summary">
            <div className="records-summary-card">
              <span>📋 Total Records</span>
              <h3>{records.length}</h3>
              <p>Maintenance services recorded</p>
            </div>

            <div className="records-summary-card">
              <span>💰 Total Spent</span>
              <h3>
                ${records.reduce(
                  (total, record) => total + Number(record.cost || 0),
                  0
                ).toFixed(2)}
              </h3>
              <p>All recorded maintenance expenses</p>
            </div>

            <div className="records-summary-card">
              <span>🔧 Last Service</span>
              <h3>
                {records.length > 0
                  ? new Date(
                    `${[...records].sort(
                      (a, b) => new Date(b.date) - new Date(a.date)
                    )[0].date}T00:00:00`
                  ).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })
                  : "N/A"}
              </h3>
              <p>Most recent maintenance</p>
            </div>
          </div>

          <div className="records-table-container">
            <table className="records-table">

              <thead>
                <tr>
                  <th>Service</th>
                  <th>Date</th>
                  <th>Mileage</th>
                  <th>Cost</th>
                  <th>Location</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {records.map((record) => (
                  <tr
                    key={record.id}
                    data-record-id={record.id}
                    className={highlightedRecordId === record.id ? "record-row-highlight" : undefined}
                  >

                    <td>
                      {record.icon || "🔧"} {record.service}
                    </td>

                    <td>{formatDate(record.date)}</td>

                    <td>
                      {Number(record.mileage).toLocaleString()} mi
                    </td>

                    <td>
                      ${Number(record.cost).toFixed(2)}
                    </td>

                    <td>
                      {record.location || "Not specified"}
                    </td>

                    <td>
                      <div className="record-action-buttons">

                        <button
                          type="button"
                          className="record-edit-button"
                          onClick={() => editRecord(record)}
                        >
                          ✏️ Edit
                        </button>

                        <button
                          type="button"
                          className="record-delete-button"
                          onClick={() => deleteRecord(record.id)}
                        >
                          🗑️ Delete
                        </button>

                      </div>
                    </td>

                  </tr>
                ))}

                {records.length === 0 && (
                  <tr>
                    <td colSpan={6} className="records-empty">
                      {recordsLoading ? "Loading records..." : "No maintenance records yet."}
                    </td>
                  </tr>
                )}

              </tbody>

            </table>
          </div>
        </div>

      )}
      {/* SERVICE INFORMATION MODAL */}
      {selectedServiceInfo && SERVICE_INFO[selectedServiceInfo] && (
        <div className="service-info-overlay">
          <div className="service-info-modal">

            <h2>{SERVICE_INFO[selectedServiceInfo].title}</h2>

            <h3>What is it?</h3>
            <p>{SERVICE_INFO[selectedServiceInfo].description}</p>

            <h3>Why is it important?</h3>
            <p>{SERVICE_INFO[selectedServiceInfo].importance}</p>

            <h3>Common Warning Signs</h3>
            <ul>
              {SERVICE_INFO[selectedServiceInfo].warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>

            <h3>Recommended Interval</h3>
            <p>{SERVICE_INFO[selectedServiceInfo].interval}</p>

            <button
              type="button"
              className="service-info-close-button"
              onClick={() => setSelectedServiceInfo(null)}
            >
              Close
            </button>

          </div>
        </div>
      )}
    </div>
  );
}

export default Maintenance;
/**
 * Home dashboard: the user's vehicles, recent maintenance, an add-vehicle form and a quick question
 * box for the AI assistant.
 *
 * **Module name:** client/Homepage  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury, Kevin Aguilar, Daniel Ray, Sopnel Saha, Angel Saavedra  
 * **Date:** 2026-10-19 (last updated 2026-11-13)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Homepage()`: loads `/api/vehicles`, each vehicle's maintenance records, and community posts
 *   (`/api/posts`) on mount.
 * - `handleAddVehicle(e)`: uploads the chosen photo (if any) and POSTs the new vehicle to
 *   `/api/vehicles`.
 * - `askAi(e)`: opens the maintenance page's diagnostics tab with the typed question.
 * - `choosePhoto(e)`, `resetAddForm()`, `handleVehicleUpdated(updated)`: add-vehicle form and photo
 *   helpers.
 * - `formatMoney(amount)`, `formatServiceDate(date)` -> display strings.
 *
 * **Important data structures:**
 *
 * `vehicles`, `maintenanceRecords`, and `posts` arrays; `newVehicle` form object.
 *
 * @module client/Homepage
 * @author Shafayat Ahmed Khan Chowdhury, Kevin Aguilar, Daniel Ray, Sopnel Saha, Angel Saavedra
 * @since 2026-10-19 (last updated 2026-11-13)
 */
import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authFetch, getToken, getTokenPayload, isLoggedIn } from './auth.js';
import { uploadVehiclePhoto } from './cloudinary.js';
import { VehiclePhoto, ChangePhotoButton } from './VehiclePhoto.jsx';
import VehicleOptionsMenu from './Components/VehicleOptionsMenu.jsx';
import { withPrimary } from './vehicleOrder.js';
import LinkedText from './Components/LinkedText.jsx';
import { formatResetTime, useSubscription } from './subscriptionContext.js';
import './Homepage.css';
import { Link } from "react-router-dom";


export default function Homepage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { subscription, openUpgradeModal } = useSubscription();
  const garageRef = useRef(null);
  const handledSearchNonceRef = useRef(null);

  // User info from token payload (falls back to 'Guest' or 'Driver')
  const userPayload = getTokenPayload();
  const displayName = userPayload?.username || 'User 1';

  // Vehicles and maintenance dynamic state (starts EMPTY for new user experience)
  const [vehicles, setVehicles] = useState([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState([]);
  const [maintenanceLoading, setMaintenanceLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(() => Boolean(getToken()));
  const [aiQuestion, setAiQuestion] = useState('');

  // Modal State for adding a vehicle
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newVehicle, setNewVehicle] = useState({
    year: '',
    make: '',
    model: '',
    trim: '',
    current_mileage: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Photo chosen in the Add Vehicle form, a preview of it, and any error from saving
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [addError, setAddError] = useState('');

  // Sample prompt pills for AI
  const promptPills = [
    'Why is my car making a noise?',
    'When should I change my brake pads?',
    'Best tires for my car?'
  ];

  // Automotive placeholder photos
  const defaultCarImages = [
    'https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=700&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1590362891988-f7780470208b?w=700&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=700&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=700&auto=format&fit=crop&q=80'
  ];

  // "Ask DriveCare AI": open the Diagnose Issue chat on the maintenance page with this question already sent.
  // Passes the main car too, if it's a saved one (sample cars aren't in the database)
  const askAi = (e) => {
    e.preventDefault();
    if (!subscription.is_pro && subscription.weekly_limit_reached) {
      openUpgradeModal('homepage');
      return;
    }
    if (!subscription.is_pro && subscription.daily_limit_reached) {
      navigate('/maintenance', { state: { tab: 'diagnostics' } });
      return;
    }
    const question = aiQuestion.trim();
    if (!question) return;
    navigate('/maintenance', {
      state: { diagnoseQuestion: question, vehicleId: vehicles[0]?.created_at ? vehicles[0].id : undefined },
    });
  };

  // Stock picture for a car without an uploaded photo (sample cars bring their own imageUrl)
  const fallbackImage = (car, index) => car?.imageUrl || defaultCarImages[index % defaultCarImages.length];

  // After a photo is changed, swap the updated vehicle into the list
  // A deleted car's maintenance records are deleted with it, so drop both from the page
  const handleVehicleDeleted = (vehicleId) => {
    // If the primary car was deleted, the next car (as the server orders them) becomes primary
    setVehicles((prev) => {
      const remaining = prev.filter((car) => car.id !== vehicleId);
      return remaining[0]?.is_primary ? remaining : withPrimary(remaining);
    });
    setMaintenanceRecords((prev) => prev.filter((record) => record.vehicleId !== vehicleId));
  };

  // Show the chosen car first, as the primary one
  const handleMadePrimary = (vehicleId) => setVehicles((prev) => withPrimary(prev, vehicleId));

  // After editing a car, also rename it in the recent maintenance list
  const handleVehicleEdited = (updated) => {
    handleVehicleUpdated(updated);
    setMaintenanceRecords((prev) => prev.map((record) => (record.vehicleId === updated.id
      ? { ...record, vehicleName: `${updated.year} ${updated.make} ${updated.model}` }
      : record)));
  };

  const handleVehicleUpdated = (updated) => {
    setVehicles((prev) => prev.map((car) => (car.id === updated.id ? { ...car, ...updated } : car)));
  };

  const choosePhoto = (e) => {
    const file = e.target.files?.[0] || null;
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : '');
  };

  const resetAddForm = () => {
    setNewVehicle({ year: '', make: '', model: '', trim: '', current_mileage: '' });
    setPhotoFile(null);
    setPhotoPreview('');
    setAddError('');
  };

  useEffect(() => {
    if (!getToken()) return;

    let ignore = false;
    authFetch('/api/posts?sort=trending&limit=3')
      .then((data) => {
        if (!ignore) setPosts(data.posts || []);
      })
      .catch((error) => console.error('Could not load trending posts:', error))
      .finally(() => {
        if (!ignore) setPostsLoading(false);
      });

    return () => { ignore = true; };
  }, []);

  // Try fetching real vehicles from backend if user is logged in
  // Load the user's vehicles and maintenance records
useEffect(() => {
  async function fetchUserData() {
    if (!getToken()) {
      setMaintenanceLoading(false);
      return;
    }

    try {
      // Fetch vehicles
      const vehicleData = await authFetch('/api/vehicles');
      const userVehicles = vehicleData.vehicles || [];

      setVehicles(userVehicles);

      // Fetch maintenance records for each vehicle
      const maintenanceResults = await Promise.all(
        userVehicles.map(async (vehicle) => {
          try {
            const data = await authFetch(
              `/api/vehicles/${vehicle.id}/maintenance`
            );

            return (data.records || []).map((record) => ({
              ...record,
              vehicleId: vehicle.id,
              vehicleName: `${vehicle.year} ${vehicle.make} ${vehicle.model}`
            }));
          } catch (error) {
            console.error(
              `Could not load maintenance for vehicle ${vehicle.id}:`,
              error
            );
            return [];
          }
        })
      );

      // Combine all vehicle maintenance records
      const allRecords = maintenanceResults.flat();

      // Sort newest services first
      allRecords.sort(
        (a, b) =>
          new Date(b.service_date) - new Date(a.service_date)
      );

      setMaintenanceRecords(allRecords);

    } catch (error) {
      console.error('Could not load dashboard data:', error);
    } finally {
      setMaintenanceLoading(false);
    }
  }

  fetchUserData();
}, []);

  // Handle Topbar search handoffs ("My Garage" / "Add Vehicle")
  useEffect(() => {
    const state = location.state;
    if (!state || (!state.openAddVehicle && !state.scrollToGarage)) return;
    if (state.searchNonce != null && handledSearchNonceRef.current === state.searchNonce) return;

    const timer = window.setTimeout(() => {
      if (state.searchNonce != null) handledSearchNonceRef.current = state.searchNonce;
      if (state.openAddVehicle) {
        setIsModalOpen(true);
      }
      if (state.scrollToGarage) {
        garageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      navigate('.', { replace: true, state: null });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [location.state, navigate]);

  // Handle adding a vehicle. Logged in: upload the photo to Cloudinary, then save the vehicle (with the photo
  // link) to the database. Logged out: keep it on this page only, as before
  const handleAddVehicle = async (e) => {
    e.preventDefault();
    if (!newVehicle.make || !newVehicle.model) return;

    setIsSubmitting(true);
    setAddError('');
    const trim = newVehicle.trim || 'Standard';

    try {
      if (getToken()) {
        // Upload first, so a failed upload doesn't leave a vehicle saved without its photo
        const photo = photoFile ? await uploadVehiclePhoto(photoFile) : null;
        const data = await authFetch('/api/vehicles', {
          method: 'POST',
          body: {
            make: newVehicle.make,
            model: newVehicle.model,
            year: parseInt(newVehicle.year, 10) || new Date().getFullYear(),
            current_mileage: newVehicle.current_mileage === '' ? null : parseInt(newVehicle.current_mileage, 10),
            photo,
          },
        });
        // trim isn't stored in the database yet, so it only lives on this page
        // A first car is the primary one
        setVehicles((prev) => [...prev, { ...data.vehicle, trim, is_primary: prev.length === 0 }]);
        // The car now shows the uploaded Cloudinary photo, so the local preview isn't needed
        if (photoPreview) URL.revokeObjectURL(photoPreview);
      } else {
        setVehicles((prev) => [...prev, {
          id: Date.now(),
          year: parseInt(newVehicle.year, 10) || new Date().getFullYear(),
          make: newVehicle.make,
          model: newVehicle.model,
          trim,
          current_mileage: parseInt(newVehicle.current_mileage, 10) || 0,
          imageUrl: photoPreview || undefined,
        }]);
      }
      resetAddForm();
      setIsModalOpen(false);
    } catch (err) {
      setAddError(err.message === 'Failed to fetch' ? "Can't reach the server. Is the backend running?" : err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dashboard statistics calculated from actual maintenance records
const totalMaintenanceRecords = maintenanceRecords.length;

const totalExpenses = maintenanceRecords.reduce(
  (total, record) => total + Number(record.cost || 0),
  0
);

const lastService = maintenanceRecords.length > 0
  ? maintenanceRecords[0]
  : null;

const formatMoney = (amount) =>
  `$${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const formatServiceDate = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="dc-dashboard">
      

      {/* ===================== MAIN CONTENT ===================== */}
      <div className="dc-home-main">
       

        {/* Dashboard Content */}
        <div className="dc-content-body">
          {/* Hero Row: Welcome Banner + Ask AI Card */}
          <section className="dc-hero-row">
            <div className="dc-welcome-banner">
              <div className="dc-banner-content">
                <h1 className="dc-banner-title">Welcome back,<br />{displayName}</h1>
                <p className="dc-banner-subtitle">
                  {vehicles.length === 0 
                    ? 'Get started by adding your first vehicle to unlock tracking, maintenance schedules, and AI-powered insights.'
                    : 'Keep your car running smoothly. Track maintenance, get AI-powered insights, and connect with a community of car enthusiasts.'
                  }
                </p>
                <button className="dc-btn-primary" onClick={() => setIsModalOpen(true)}>
                  <span>+ Add Vehicle</span>
                  <span className="dc-btn-arrow">→</span>
                </button>
              </div>
              <div className="dc-banner-car-image">
                <VehiclePhoto
                  vehicle={vehicles[0]}
                  width={800}
                  height={500}
                  fallback={vehicles[0] ? fallbackImage(vehicles[0], 0) : "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=800&auto=format&fit=crop&q=80"}
                />
              </div>
            </div>

            {/* AI Assistant Card */}
            <div className="dc-ai-card">
              <div className="dc-ai-header">
                <div className="dc-ai-icon-badge">✨</div>
                <div className="dc-ai-header-copy">
                  <div className="dc-ai-title-row">
                    <h3 className="dc-ai-title">Ask DriveCare AI</h3>
                    <span className={`dc-ai-quota-pill ${subscription.is_pro ? 'pro' : subscription.limit_reached ? 'limit' : 'trial'}`}>
                      {subscription.is_pro
                        ? '👑 Pro · Unlimited'
                        : subscription.weekly_limit_reached
                          ? `🔒 0/${subscription.weekly_limit ?? 10} wk left`
                          : subscription.daily_limit_reached
                            ? `⏳ 0/${subscription.daily_limit ?? 3} today · ${subscription.weekly_remaining ?? 0}/${subscription.weekly_limit ?? 10} wk`
                            : `✨ ${subscription.daily_remaining ?? 3}/${subscription.daily_limit ?? 3} today · ${subscription.weekly_remaining ?? 10}/${subscription.weekly_limit ?? 10} wk`}
                    </span>
                  </div>
                  <p className="dc-ai-subtitle">
                    Get instant answers about maintenance, repairs, and your specific vehicle.
                  </p>
                </div>
              </div>

              {!subscription.is_pro && subscription.limit_reached ? (
                <div className="dc-ai-paywall">
                  {subscription.daily_limit_reached && !subscription.weekly_limit_reached ? (
                    <p>
                      ⏳ <strong>Daily limit reached</strong> ({subscription.daily_used}/{subscription.daily_limit ?? 3} today).
                      Resets <strong>{formatResetTime(subscription.daily_resets_at)}</strong> ({subscription.weekly_remaining}/{subscription.weekly_limit ?? 10} weekly left).
                      Upgrade to <strong>DriveCare Pro ($3.99/mo)</strong> anytime for unlimited AI.
                    </p>
                  ) : (
                    <p>
                      🔒 <strong>Weekly limit reached</strong> ({subscription.weekly_used}/{subscription.weekly_limit ?? 10} this week).
                      Resets <strong>{formatResetTime(subscription.weekly_resets_at)}</strong>.
                      Upgrade to <strong>DriveCare Pro ($3.99/mo)</strong> for unlimited answers.
                    </p>
                  )}
                  <div className="dc-ai-paywall-actions">
                    <button
                      type="button"
                      className="dc-ai-upgrade-btn"
                      onClick={() => openUpgradeModal(subscription.weekly_limit_reached ? 'homepage-weekly' : 'homepage-daily')}
                    >
                      👑 Upgrade — $3.99/mo
                    </button>
                    <button
                      type="button"
                      className="dc-ai-plans-btn"
                      onClick={() => navigate('/maintenance', { state: { tab: 'diagnostics' } })}
                    >
                      Chat History
                    </button>
                    <button
                      type="button"
                      className="dc-ai-plans-btn"
                      onClick={() => navigate('/pricing')}
                    >
                      View Plans
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* A form so both the → button and the Enter key send the question */}
                  <form className="dc-ai-input-wrapper" onSubmit={askAi}>
                <input 
                  type="text" 
                  placeholder={vehicles.length > 0 ? `Ask a question about your ${vehicles[0].make}...` : "Ask a question about your car..."}
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  className="dc-ai-input"
                />
                <button type="submit" className="dc-ai-submit-btn" aria-label="Send" disabled={!aiQuestion.trim()}>
                  →
                </button>
              </form>

              <div className="dc-ai-pills">
                {promptPills.map((pill, idx) => (
                  <button 
                    key={idx}
                    className="dc-ai-pill-btn"
                    onClick={() => setAiQuestion(pill)}
                  >
                    {pill}
                  </button>
                ))}
              </div>
                </>
              )}
            </div>
          </section>

          {/* Metric Stats Row (Dynamic numbers based on user's cars) */}
          <section className="dc-stats-row">
            <div className="dc-stat-card" onClick={() => setIsModalOpen(true)}>
              <div className="dc-stat-icon-wrapper blue">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.7 2 10.8 2 11v5c0 .6.4 1 1 1h2" />
                  <circle cx="7" cy="17" r="2" />
                  <circle cx="17" cy="17" r="2" />
                </svg>
              </div>
              <div className="dc-stat-details">
                <span className="dc-stat-number">{vehicles.length}</span>
                <span className="dc-stat-label">Vehicles in Garage</span>
              </div>
              <span className="dc-stat-chevron">›</span>
            </div>

            <div className="dc-stat-card" onClick={() => navigate('/maintenance')}>
              <div className="dc-stat-icon-wrapper light-blue">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                </svg>
              </div>
              <div className="dc-stat-details">
                <span className="dc-stat-number">{maintenanceLoading ? '...' : totalMaintenanceRecords}
                </span>
                <span className="dc-stat-label">Maintenance Records</span>
              </div>
              <span className="dc-stat-chevron">›</span>
            </div>

            <div className="dc-stat-card" onClick={() => navigate('/maintenance')}>
  <div className="dc-stat-icon-wrapper soft-blue">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  </div>

  <div className="dc-stat-details">
    <span className="dc-stat-number">
      {maintenanceLoading
        ? '...'
        : lastService
          ? formatServiceDate(lastService.service_date)
          : 'None yet'}
    </span>

    <span className="dc-stat-label">Last Service</span>
  </div>

  <span className="dc-stat-chevron">›</span>
</div>
          

        <div className="dc-stat-card" onClick={() => navigate('/maintenance')}>
              <div className="dc-stat-icon-wrapper pale-blue">
                <span className="dc-currency-symbol">$</span>
              </div>
              <div className="dc-stat-details">
                <span className="dc-stat-number">{maintenanceLoading ? '...' : formatMoney(totalExpenses)}
                </span>
                <span className="dc-stat-label">Total Expenses</span>
              </div>
              <span className="dc-stat-chevron">›</span>
            </div>
          </section>

          {/* 3-Column Content Layout */}
          <section className="dc-columns-grid">
            {/* COLUMN 1: My Vehicles */}
            <div className="dc-grid-col" ref={garageRef}>
              <div className="dc-section-header">
                <h2>My Vehicles</h2>
                {vehicles.length > 0 && <span className="dc-view-all">Total: {vehicles.length}</span>}
              </div>

              {/* EMPTY STATE: Shown when user has 0 cars */}
              {vehicles.length === 0 ? (
                <div className="dc-empty-state-card">
                  <div className="dc-empty-icon">🚗</div>
                  <h3>Your garage is empty</h3>
                  <p>You haven't added any vehicles yet. Add your car to start keeping track of mileage, repairs, and services.</p>
                  <button className="dc-btn-primary" onClick={() => setIsModalOpen(true)}>
                    + Add Your First Vehicle
                  </button>
                </div>
              ) : (
                /* POPULATED STATE: Render cars dynamically */
                <>
                  {/* Primary Vehicle */}
                  <div className="dc-vehicle-card primary">
                    <div className="dc-vehicle-img-wrapper">
                      <VehiclePhoto vehicle={vehicles[0]} width={700} height={320} fallback={fallbackImage(vehicles[0], 0)} />
                      <span className="dc-badge primary">Primary</span>
                      {/* Only saved vehicles (not sample data) can have a photo uploaded */}
                      {isLoggedIn() && vehicles[0].created_at && (
                        <ChangePhotoButton vehicle={vehicles[0]} onUpdated={handleVehicleUpdated} />
                      )}
                    </div>
                    <div className="dc-vehicle-body">
                      <div className="dc-vehicle-title-row">
                        <div>
                          <h3>{vehicles[0].year} {vehicles[0].make} {vehicles[0].model}</h3>
                          <p className="dc-vehicle-trim">{vehicles[0].trim}</p>
                        </div>
                        {isLoggedIn() && vehicles[0].created_at && (
                          <VehicleOptionsMenu
                            vehicle={vehicles[0]}
                            onUpdated={handleVehicleEdited}
                            onDeleted={handleVehicleDeleted}
                            onMadePrimary={handleMadePrimary}
                          />
                        )}
                      </div>

                      <div className="dc-vehicle-tags">
                        <span className="dc-tag">📅 {vehicles[0].year}</span>
                        <span className="dc-tag">⚙ {vehicles[0].make}</span>
                        <span className="dc-tag">{vehicles[0].model}</span>
    
                      </div>

                      <div className="dc-vehicle-odometer">
                        <span>🛣 {Number(vehicles[0].current_mileage || 0).toLocaleString()} miles</span>
                      </div>
                    </div>
                  </div>

                  {/* Secondary Vehicles */}
                  {vehicles.slice(1).map((car, i) => (
                    <div key={car.id} className="dc-vehicle-card secondary">
                      {isLoggedIn() && car.created_at && (
                        <VehicleOptionsMenu
                          vehicle={car}
                          onUpdated={handleVehicleEdited}
                          onDeleted={handleVehicleDeleted}
                          onMadePrimary={handleMadePrimary}
                          className="dc-secondary-options"
                        />
                      )}
                      <VehiclePhoto vehicle={car} width={160} height={120} fallback={fallbackImage(car, i + 1)} className="dc-small-thumb" />
                      <div className="dc-secondary-details">
                        <h4>{car.year} {car.make} {car.model}</h4>
                        <p className="dc-vehicle-trim">{car.trim}</p>
                        <span className="dc-vehicle-odometer-small">
                          🛣 {Number(car.current_mileage || 0).toLocaleString()} miles
                        </span>
                      </div>
                    </div>
                  ))}

                  <button className="dc-add-vehicle-outline-btn" onClick={() => setIsModalOpen(true)}>
                    <span>⊕ Add Another Vehicle</span>
                  </button>
                </>
              )}
            </div>

            {/* COLUMN 2: RECENT MAINTENANCE */}
            <div className="dc-grid-col">
              

              {/* Recent Maintenance Section */}
              <div className="dc-section-header">
                <h2>Recent Maintenance</h2>
                <span className="dc-view-all" onClick={() => navigate('/maintenance')} style={{ cursor: 'pointer' }}>View All →</span>
              </div>

              {maintenanceLoading ? (
  <div className="dc-empty-state-card small">
    <p>Loading maintenance records...</p>
  </div>
) : maintenanceRecords.length === 0 ? (
  <div className="dc-empty-state-card small">
    <div className="dc-empty-icon-small">📋</div>
    <h4>No service records</h4>
    <p>Completed repairs and logged services will show up here.</p>
  </div>
) : (
  <div className="dc-service-list recent">
    {maintenanceRecords.slice(0, 3).map((record) => (
      <div
        key={`${record.vehicleId}-${record.id}`}
        className="dc-service-item"
        onClick={() => navigate('/maintenance')}
      >
        <div className="dc-service-icon green">✓</div>

        <div className="dc-service-info">
          <div className="dc-service-top">
            <span className="dc-service-name">
              {record.service_type || record.title || 'Maintenance Service'}
            </span>

            <span className="dc-service-price">
              {formatMoney(record.cost)}
            </span>
          </div>

          <span className="dc-service-sub">
            {record.service_date
              ? formatServiceDate(record.service_date)
              : 'Date unavailable'}
            {' • '}
            {record.vehicleName}
            {record.mileage != null &&
              ` • ${Number(record.mileage).toLocaleString()} mi`}
          </span>
        </div>

        <span className="dc-item-arrow">›</span>
      </div>
    ))}
  </div>
)} 
            </div>

            {/* COLUMN 3: Community Feed */}
            <div className="dc-grid-col">
              <div className="dc-section-header">

                <h2>Trending Community Posts</h2>
                
                <Link to="/community" state={{ tab: "trending" }} className="dc-view-all">
                View All →
                </Link>
              </div>

              {postsLoading ? (
                <div className="dc-empty-state-card small">
                  <h4>Loading trending posts...</h4>
                </div>
              ) : posts.length === 0 ? (
                <div className="dc-empty-state-card small">
                  <div className="dc-empty-icon-small">💬</div>
                  <h4>No community posts yet</h4>
                  <p>Share maintenance tips or ask questions in the Community tab.</p>
                </div>
              ) : (
                posts.map((post) => (
                  <div key={post.id} className="dc-feed-card">
                    <div className="dc-feed-header">
                      {post.avatar_url ? (
                        <img
                          src={post.avatar_url}
                          alt={post.username}
                          className="dc-feed-avatar"
                        />
                      ) : (
                        <div className="dc-feed-avatar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#e2e8f0', fontWeight: 700, color: '#334155' }}>
                          {(post.username || 'U')[0].toUpperCase()}
                        </div>
                      )}
                      <div className="dc-feed-user">
                        <span className="dc-feed-name">{post.username}</span>
                        <span className="dc-feed-time">
                          {post.created_at
                            ? new Date(post.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : 'Recently'}
                          {post.vehicle_make ? ` • ${post.vehicle_year || ''} ${post.vehicle_make} ${post.vehicle_model || ''}`.trimEnd() : ''}
                        </span>
                      </div>
                      {post.topic && <span className="dc-tag">{post.topic}</span>}
                    </div>
                    {post.body && <p className="dc-feed-text"><LinkedText text={post.body} /></p>}
                    {post.image_url && (
                      <div className="dc-feed-img-wrapper">
                        <img
                          src={post.image_url}
                          alt={post.topic || 'Community post'}
                          className="dc-feed-img"
                        />
                      </div>
                    )}
                    <div className="dc-feed-footer">
                      <div className="dc-feed-actions">
                        <button className="dc-feed-btn" onClick={() => navigate('/community')}>
                          ❤️ <span>{post.like_count ?? 0}</span>
                        </button>
                        <button className="dc-feed-btn" onClick={() => navigate('/community')}>
                          💬 <span>{post.comment_count ?? 0}</span>
                        </button>
                      </div>
                      <button type="button" className="dc-feed-btn" onClick={() => navigate('/community?post=' + encodeURIComponent(post.id), { state: { flashPost: true } })}>
                        View →
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ===================== ADD VEHICLE MODAL ===================== */}
      {isModalOpen && (
        <div className="dc-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="dc-modal-container" onClick={(e) => e.stopPropagation()}>
            <div className="dc-modal-header">
              <h3>Add New Vehicle</h3>
              <button className="dc-modal-close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleAddVehicle} className="dc-modal-form">
              <div className="dc-form-row">
                <div className="dc-form-group">
                  <label>Year</label>
                  <input 
                    type="number" 
                    required 
                    min="1980" 
                    max="2030"
                    value={newVehicle.year}
                    onChange={(e) => setNewVehicle({...newVehicle, year: e.target.value})}
                    placeholder="e.g. 2022"
                  />
                </div>
                <div className="dc-form-group">
                  <label>Make</label>
                  <input 
                    type="text" 
                    required 
                    value={newVehicle.make}
                    onChange={(e) => setNewVehicle({...newVehicle, make: e.target.value})}
                    placeholder="e.g. Dodge, Toyota, BMW"
                  />
                </div>
              </div>

              <div className="dc-form-row">
                <div className="dc-form-group">
                  <label>Model</label>
                  <input 
                    type="text" 
                    required 
                    value={newVehicle.model}
                    onChange={(e) => setNewVehicle({...newVehicle, model: e.target.value})}
                    placeholder="e.g. Charger, Corolla, M3"
                  />
                </div>
                <div className="dc-form-group">
                  <label>Trim / Edition (Optional)</label>
                  <input 
                    type="text" 
                    value={newVehicle.trim}
                    onChange={(e) => setNewVehicle({...newVehicle, trim: e.target.value})}
                    placeholder="e.g. Hellcat, LE, Sport"
                  />
                </div>
              </div>

              <div className="dc-form-group">
                <label>Current Mileage</label>
                <input 
                  type="number" 
                  value={newVehicle.current_mileage}
                  min = "0"
                  onChange={(e) => setNewVehicle({...newVehicle, current_mileage: e.target.value})}
                  placeholder="e.g. 42500"
                />
              </div>

              <div className="dc-form-group">
                <label>Photo (Optional)</label>
                <input type="file" accept="image/*" onChange={choosePhoto} />
                {photoPreview && <img src={photoPreview} alt="Selected vehicle" className="dc-photo-preview" />}
                <span className="dc-form-hint">JPG, PNG or HEIC, up to 10 MB. Leave blank for an automatic photo.</span>
              </div>

              {addError && <p className="dc-form-error">{addError}</p>}

              <div className="dc-modal-actions">
                <button 
                  type="button" 
                  className="dc-modal-btn cancel" 
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="dc-modal-btn submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : 'Add Vehicle to Garage'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

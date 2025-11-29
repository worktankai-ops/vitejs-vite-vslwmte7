import React, { useState, useEffect, useMemo } from 'react';
import { filterProperties } from '../utils/filterProperties';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken,
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  where,
  orderBy, 
  serverTimestamp,
  deleteDoc,
  doc,
  updateDoc,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { 
  Home, Search, Plus, MapPin, DollarSign, Filter, Phone, Mail, 
  Building, Coffee, Bed, X, Check, User, Key, Calendar, 
  MessageSquare, Star, Wrench, Shield, Heart, Eye, CreditCard,
  Video, FileText, Activity, Briefcase, Zap, CheckCircle, LogOut, Lock,
  Sparkles, Bot, Wand2, Calculator
} from 'lucide-react';

// --- Firebase Configuration ---
// Note: In a Lovable/Vite env, use import.meta.env.VITE_FIREBASE_CONFIG or similar
const firebaseConfigRaw = import.meta.env.VITE_FIREBASE_CONFIG || (typeof __firebase_config !== 'undefined' ? __firebase_config : '{}');
let firebaseConfig = {};
try {
  firebaseConfig = typeof firebaseConfigRaw === 'string' ? JSON.parse(firebaseConfigRaw) : firebaseConfigRaw;
} catch (e) {
  console.warn('Invalid VITE_FIREBASE_CONFIG JSON; using fallback', e);
  firebaseConfig = {};
}
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = import.meta.env.VITE_APP_ID || (typeof __app_id !== 'undefined' ? __app_id : 'default-app-id');

// --- Gemini API Helper ---
const callGemini = async (prompt) => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY || window.__gemini_api_key || ""; // prefer env var, fallback to window global
  if (!apiKey) {
    console.warn("Gemini API Key is missing. AI features will respond with mock data or fail.");
    // Return mock response if no key for demo purposes
    return null;
  }
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
  
  const payload = {
    contents: [{ parts: [{ text: prompt }] }]
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "I couldn't generate a response at this time.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error connecting to AI service.";
  }
};

// --- Constants & Mock Data helpers ---
const PROPERTY_TYPES = [
  { id: 'apartment', label: 'Apartment', icon: Building, category: 'residential' },
  { id: 'house', label: 'House', icon: Home, category: 'residential' },
  { id: 'room', label: 'Room', icon: Bed, category: 'residential' },
  { id: 'commercial', label: 'Commercial', icon: Coffee, category: 'commercial' },
  { id: 'office', label: 'Office Space', icon: Briefcase, category: 'commercial' },
  { id: 'event', label: 'Event Space', icon: Calendar, category: 'event' },
];

const AMENITIES_LIST = [
  "WiFi", "AC", "Pool", "Gym", "Parking", "Pet Friendly", 
  "Furnished", "Dishwasher", "Balcony", "Security", "Conference Room", "Loading Dock",
  "Sound System", "Stage", "Catering Area"
];

const HAPPY_CLIENTS = [
  {
    category: "Residential Living",
    image: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&q=80&w=800",
    quote: "We found our dream home in record time!",
    name: "The Johnsons"
  },
  {
    category: "Business & Retail",
    image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&q=80&w=800",
    quote: "Our new office space has transformed our team culture.",
    name: "StartUp Inc."
  },
  {
    category: "Events & Venues",
    image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=800",
    quote: "The perfect venue for our company gala.",
    name: "Event Horizon Co."
  }
];

// --- Components ---

const Badge = ({ children, className = "", color = "indigo" }) => {
  const colors = {
    indigo: "bg-indigo-100 text-indigo-800",
    green: "bg-green-100 text-green-800",
    yellow: "bg-yellow-100 text-yellow-800",
    red: "bg-red-100 text-red-800",
    gray: "bg-gray-100 text-gray-800",
    purple: "bg-purple-100 text-purple-800",
    blue: "bg-blue-100 text-blue-800",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors[color] || colors.indigo} ${className}`}>
      {children}
    </span>
  );
};

const Button = ({ children, onClick, variant = 'primary', className = "", icon: Icon, disabled = false, fullWidth = false }) => {
  const baseStyles = "inline-flex items-center justify-center px-4 py-2 border text-sm font-medium rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors";
  const variants = {
    primary: "border-transparent text-white bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500",
    secondary: "border-gray-300 text-gray-700 bg-white hover:bg-gray-50 focus:ring-indigo-500",
    danger: "border-transparent text-white bg-red-600 hover:bg-red-700 focus:ring-red-500",
    success: "border-transparent text-white bg-green-600 hover:bg-green-700 focus:ring-green-500",
    ghost: "border-transparent text-indigo-600 bg-transparent hover:bg-indigo-50 shadow-none",
    ai: "border-transparent text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 shadow-sm"
  };

  return (
    <button 
      onClick={onClick} 
      className={`${baseStyles} ${variants[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled}
    >
      {Icon && <Icon className="w-4 h-4 mr-2" />}
      {children}
    </button>
  );
};

const Input = ({ label, type = "text", value, onChange, placeholder, required = false, icon: Icon }) => (
  <div className="mb-4">
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    <div className="relative rounded-md shadow-sm">
      {Icon && (
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Icon className="h-4 w-4 text-gray-400" />
        </div>
      )}
      <input
        type={type}
        required={required}
        className={`focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-gray-300 rounded-md p-2 border ${Icon ? 'pl-10' : ''}`}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    </div>
  </div>
);

// --- Main Application ---

export default function CadeSpace() {
  // --- Global State ---
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null); 
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('auth'); 
  const [userMode, setUserMode] = useState('tenant'); 
  
  // --- Data State ---
  const [properties, setProperties] = useState([]);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [myBookings, setMyBookings] = useState([]);
  const [myMaintenance, setMyMaintenance] = useState([]);
  
  // --- Filter State ---
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    type: 'all',
    minPrice: '',
    maxPrice: '',
    beds: 'any',
    petFriendly: false,
    furnished: false
  });
  const [showFilters, setShowFilters] = useState(false);

  // --- Auth & Initial Load ---
  useEffect(() => {
    // If running in a regular app, replace signInWithCustomToken with standard Firebase Auth logic if needed
    // or keep as is if using the provided token environment
    const initAuth = async () => {
      const initialAuthToken = import.meta.env.VITE_INITIAL_AUTH_TOKEN || (typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null);
      if (initialAuthToken) {
        await signInWithCustomToken(auth, initialAuthToken);
      } else {
        // In a real app, you might not want auto-login for guests on the Auth page, 
        // but for this demo environment we handle session state via onAuthStateChanged
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // Fetch Profile from Firestore
        try {
          const profileRef = doc(db, 'artifacts', appId, 'users', currentUser.uid, 'profile', 'data');
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            const data = profileSnap.data();
            setUserProfile(data);
            setUserMode(data.role); 
            setView('browse');
          } else {
             // User authenticated but no profile doc -> stay on Auth to create profile
             setView('auth');
          }
        } catch (e) {
          console.error("Profile fetch error", e);
        }
      } else {
        setUser(null);
        setUserProfile(null);
        setView('auth');
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Realtime Data Listeners ---
  useEffect(() => {
    if (!user || !userProfile) return;
    
    // 1. Properties
    const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'properties'), orderBy('createdAt', 'desc'));
    const unsubProps = onSnapshot(q, (snapshot) => {
      setProperties(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // 2. Bookings
    const bookingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'bookings');
    const unsubBookings = onSnapshot(bookingsRef, (snap) => {
      setMyBookings(snap.docs.map(d => ({id: d.id, ...d.data()})));
    });

    // 3. Maintenance
    const maintRef = collection(db, 'artifacts', appId, 'public', 'data', 'maintenance');
    const unsubMaint = onSnapshot(maintRef, (snap) => {
      setMyMaintenance(snap.docs.map(d => ({id: d.id, ...d.data()})));
    });

    return () => { unsubProps(); unsubBookings(); unsubMaint(); };
  }, [user, userProfile]);


  // --- Actions ---

  const handleAuth = async (isSignUp, role, formData) => {
    setLoading(true);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        const cred = await signInAnonymously(auth);
        currentUser = cred.user;
      }

      const profileRef = doc(db, 'artifacts', appId, 'users', currentUser.uid, 'profile', 'data');

      if (isSignUp) {
        const profileData = {
          role,
          name: formData.name,
          email: formData.email,
          createdAt: serverTimestamp(),
          ...(role === 'landlord' ? {
             businessName: formData.businessName,
             taxId: formData.taxId,
             address: formData.address,
             phone: formData.phone,
             isVerified: false
          } : {
             phone: formData.phone
          })
        };
        await setDoc(profileRef, profileData);
        setUserProfile(profileData);
        setUserMode(role);
      } else {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
           const data = snap.data();
           setUserProfile(data);
           setUserMode(data.role);
        } else {
           alert("Account not found. Please sign up.");
           setLoading(false);
           return;
        }
      }
      setUser(currentUser);
      setView('browse');
    } catch (err) {
      console.error("Auth Error", err);
      alert("Authentication failed. Please try again.");
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setUserProfile(null);
    setView('auth');
  };

  const handleCreateListing = async (formData) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'properties'), {
        ...formData,
        price: Number(formData.price),
        bedrooms: Number(formData.bedrooms || 0),
        bathrooms: Number(formData.bathrooms || 0),
        size: Number(formData.size || 0),
        ownerId: user.uid,
        ownerName: userProfile?.businessName || userProfile?.name || 'Unknown',
        createdAt: serverTimestamp(),
        reviews: [],
        rating: 0
      });
      setView('browse');
    } catch (err) {
      alert("Error creating listing");
    }
  };

  const handleBooking = async (type, date, note) => {
    if (!user || !selectedProperty) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'bookings'), {
        propertyId: selectedProperty.id,
        propertyTitle: selectedProperty.title,
        tenantId: user.uid,
        tenantName: userProfile?.name,
        ownerId: selectedProperty.ownerId,
        type, 
        date,
        note,
        status: 'pending',
        createdAt: serverTimestamp()
      });
      alert(type === 'viewing' ? "Viewing requested!" : "Application submitted!");
      setView('dashboard');
    } catch (err) { alert("Error processing request"); }
  };

  const handleMaintenanceRequest = async (subject, description, priority) => {
    if (!user || !selectedProperty) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'maintenance'), {
        propertyId: selectedProperty.id,
        propertyTitle: selectedProperty.title,
        tenantId: user.uid,
        ownerId: selectedProperty.ownerId,
        subject,
        description,
        priority,
        status: 'open',
        createdAt: serverTimestamp()
      });
      alert("Request submitted");
      setView('dashboard');
    } catch (err) { console.error(err); }
  };

  const handleAddReview = async (rating, comment) => {
    if (!user || !selectedProperty) return;
    try {
      const propertyRef = doc(db, 'artifacts', appId, 'public', 'data', 'properties', selectedProperty.id);
      const newReview = { userId: user.uid, rating, comment, date: new Date().toISOString() };
      const currentReviews = selectedProperty.reviews || [];
      const updatedReviews = [...currentReviews, newReview];
      const avgRating = updatedReviews.reduce((acc, curr) => acc + curr.rating, 0) / updatedReviews.length;
      await updateDoc(propertyRef, { reviews: updatedReviews, rating: avgRating });
      setSelectedProperty(prev => ({...prev, reviews: updatedReviews, rating: avgRating}));
    } catch (err) { console.error(err); }
  };

  // --- Derived State for Filtering ---
  const filteredProperties = useMemo(() => filterProperties(properties, searchTerm, filters), [properties, searchTerm, filters]);

  const residentialProps = useMemo(() => filteredProperties.filter(p => ['apartment', 'house', 'room'].includes(p.type)), [filteredProperties]);
  const commercialProps = useMemo(() => filteredProperties.filter(p => ['commercial', 'office'].includes(p.type)), [filteredProperties]);
  const eventProps = useMemo(() => filteredProperties.filter(p => ['event'].includes(p.type)), [filteredProperties]);

  // --- Components ---

  const AuthPage = () => {
    const [isSignUp, setIsSignUp] = useState(false);
    const [role, setRole] = useState('tenant');
    const [formData, setFormData] = useState({
      email: '', password: '', name: '', businessName: '', taxId: '', address: '', phone: ''
    });

    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center">
            <div className="bg-indigo-600 p-3 rounded-xl">
              <Home className="h-10 w-10 text-white" />
            </div>
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            {isSignUp ? 'Create your CadeSpace account' : 'Sign in to CadeSpace'}
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
             Connecting tenants, landlords, and businesses.
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-100">
            {isSignUp && (
              <div className="flex justify-center mb-6 bg-gray-100 p-1 rounded-lg">
                <button
                  onClick={() => setRole('tenant')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${role === 'tenant' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Tenant
                </button>
                <button
                  onClick={() => setRole('landlord')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${role === 'landlord' ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  Landlord / Business
                </button>
              </div>
            )}

            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); handleAuth(isSignUp, role, formData); }}>
              <Input 
                 label="Email address" 
                 type="email" 
                 icon={Mail}
                 required 
                 value={formData.email} 
                 onChange={e => setFormData({...formData, email: e.target.value})} 
              />
              <Input 
                 label="Password" 
                 type="password" 
                 icon={Lock}
                 required 
                 value={formData.password} 
                 onChange={e => setFormData({...formData, password: e.target.value})} 
              />

              {isSignUp && (
                <>
                  <div className="border-t border-gray-100 my-4 pt-4">
                    <h3 className="text-sm font-bold text-gray-900 mb-3">{role === 'tenant' ? 'Personal Details' : 'Business Details'}</h3>
                    <Input 
                       label={role === 'tenant' ? "Full Name" : "Representative Name"}
                       required 
                       value={formData.name} 
                       onChange={e => setFormData({...formData, name: e.target.value})} 
                    />
                    <Input 
                       label="Phone Number" 
                       type="tel"
                       icon={Phone}
                       required 
                       value={formData.phone} 
                       onChange={e => setFormData({...formData, phone: e.target.value})} 
                    />
                    
                    {role === 'landlord' && (
                      <div className="animate-fade-in space-y-4">
                        <Input 
                           label="Business/Agency Name" 
                           required 
                           value={formData.businessName} 
                           onChange={e => setFormData({...formData, businessName: e.target.value})} 
                        />
                        <Input 
                           label="Tax ID / EIN" 
                           required 
                           value={formData.taxId} 
                           onChange={e => setFormData({...formData, taxId: e.target.value})} 
                        />
                         <Input 
                           label="Business Address" 
                           required 
                           icon={MapPin}
                           value={formData.address} 
                           onChange={e => setFormData({...formData, address: e.target.value})} 
                        />
                      </div>
                    )}
                  </div>
                </>
              )}

              <Button fullWidth type="submit" className="mt-4">
                {isSignUp ? 'Create Account' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500">
                    {isSignUp ? 'Already have an account?' : 'New to CadeSpace?'}
                  </span>
                </div>
              </div>

              <div className="mt-6">
                 <Button variant="ghost" fullWidth onClick={() => setIsSignUp(!isSignUp)}>
                    {isSignUp ? 'Sign in instead' : 'Create an account'}
                 </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const Navbar = () => (
    <nav className="bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center cursor-pointer" onClick={() => setView('browse')}>
            <div className="bg-indigo-600 p-2 rounded-lg mr-3">
              <Home className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-gray-900 hidden sm:block">Cade Space</span>
          </div>
          <div className="flex items-center space-x-3">
            {userProfile && (
               <div className="hidden md:flex flex-col items-end mr-2">
                  <span className="text-sm font-bold text-gray-700">{userProfile.name}</span>
                  <span className="text-xs text-gray-500 uppercase">{userProfile.role === 'landlord' ? userProfile.businessName : 'Tenant'}</span>
               </div>
            )}
            
            {userMode === 'landlord' && (
               <Button variant="ghost" onClick={() => setView('subscription')} className="hidden sm:flex text-indigo-600">Pricing</Button>
            )}
            
            <Badge color={userMode === 'landlord' ? 'indigo' : 'green'}>{userMode === 'landlord' ? 'Landlord' : 'Tenant'}</Badge>

            <Button variant="ghost" onClick={() => setView('dashboard')} icon={User} className="hidden sm:flex">Dashboard</Button>
            {userMode === 'landlord' && (
              <Button onClick={() => setView('create')} icon={Plus} className="hidden sm:flex">Post</Button>
            )}
             <Button variant="ghost" onClick={() => setView('dashboard')} className="sm:hidden"><User className="w-5 h-5"/></Button>
             
             <button onClick={handleLogout} className="text-gray-400 hover:text-red-500 ml-2">
                <LogOut className="w-5 h-5" />
             </button>
          </div>
        </div>
      </div>
    </nav>
  );

  const SubscriptionPlans = () => {
    const plans = [
      {
        title: 'Residential',
        price: '5',
        period: 'month',
        description: 'Perfect for homeowners and agents listing apartments or houses.',
        features: ['List Apartments & Houses', 'Standard Search Visibility', 'Up to 5 Active Listings', 'Basic Analytics', 'Standard Support'],
        icon: Home,
        color: 'blue'
      },
      {
        title: 'Commercial',
        price: '8',
        period: 'month',
        description: 'Designed for office spaces, retail shops, and commercial properties.',
        features: ['List Offices & Shops', 'High Search Visibility', 'Up to 15 Active Listings', 'Business Verification Badge', 'Priority Support'],
        icon: Briefcase,
        color: 'indigo',
        recommended: true
      },
      {
        title: 'Event Spaces',
        price: '13',
        period: 'month',
        description: 'For halls, venues, and specialized event locations.',
        features: ['List Event Venues', 'Premium Homepage Feature', 'Unlimited Listings', 'Booking Management System', '24/7 Dedicated Support', 'Virtual Tour Hosting'],
        icon: Calendar,
        color: 'purple'
      }
    ];

    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
            Choose Your Plan
          </h2>
          <p className="mt-4 text-xl text-gray-500">
            Transparent pricing for every type of property.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((plan) => (
            <div key={plan.title} className={`relative bg-white rounded-2xl shadow-xl flex flex-col overflow-hidden border-2 ${plan.recommended ? 'border-indigo-500 transform scale-105 z-10' : 'border-transparent'}`}>
              {plan.recommended && (
                <div className="absolute top-0 right-0 bg-indigo-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg uppercase tracking-wide">
                  Recommended
                </div>
              )}
              <div className="p-8 flex-1">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 bg-${plan.color}-100 text-${plan.color}-600`}>
                  <plan.icon className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{plan.title}</h3>
                <p className="text-gray-500 text-sm mb-6 h-10">{plan.description}</p>
                <div className="flex items-baseline mb-6">
                  <span className="text-4xl font-extrabold text-gray-900">${plan.price}</span>
                  <span className="ml-2 text-gray-500">/{plan.period}</span>
                </div>
                <ul className="space-y-4 mb-8">
                  {plan.features.map((feature, idx) => (
                    <li key={idx} className="flex items-start">
                      <CheckCircle className={`w-5 h-5 text-${plan.color}-500 mr-2 flex-shrink-0`} />
                      <span className="text-sm text-gray-600">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-8 bg-gray-50 border-t border-gray-100">
                <Button fullWidth onClick={() => alert(`Subscribed to ${plan.title} plan!`)} className={plan.recommended ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-gray-800 hover:bg-gray-900'}>
                  Get Started
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const CreateListingForm = () => {
    const [localData, setLocalData] = useState({
      title: '', description: '', price: '', location: '', type: 'apartment',
      bedrooms: '1', bathrooms: '1', size: '', imageUrl: '', amenities: []
    });
    const [isGenerating, setIsGenerating] = useState(false);
    const [isEstimating, setIsEstimating] = useState(false);

    const toggleAmenity = (am) => {
      setLocalData(prev => ({
        ...prev,
        amenities: prev.amenities.includes(am) 
          ? prev.amenities.filter(a => a !== am)
          : [...prev.amenities, am]
      }));
    };

    const handleGenerateDescription = async () => {
      if (!localData.type || !localData.location) {
        alert("Please fill in basic details (Type, Location, Amenities) first!");
        return;
      }
      setIsGenerating(true);
      const prompt = `Write a compelling and professional rental listing description for a ${localData.type} located in ${localData.location}. \n      Key details: ${localData.bedrooms} bedrooms, ${localData.bathrooms} bathrooms, ${localData.size || 'spacious'} sqft. \n      Price: $${localData.price}/month.\n      Amenities: ${localData.amenities.join(', ')}. \n      Tone: Inviting and professional. Keep it under 150 words.`;

      const description = await callGemini(prompt);
      if (description) {
        setLocalData(prev => ({ ...prev, description }));
      }
      setIsGenerating(false);
    };

    const handleEstimatePrice = async () => {
      if (!localData.type || !localData.location) {
         alert("Enter Location and Type to estimate price.");
         return;
      }
      setIsEstimating(true);
      const prompt = `Estimate a monthly rent price for a ${localData.bedrooms}-bedroom ${localData.type} in ${localData.location}. \n      Amenities: ${localData.amenities.join(', ')}.\n      Return ONLY a single number (e.g., 2500) representing the estimated price in USD. Do not add currency symbols or text.`;
      
      const priceText = await callGemini(prompt);
      const estimatedPrice = parseInt(priceText?.match(/\d+/)?.[0] || "0");
      
      if (estimatedPrice > 0) {
        setLocalData(prev => ({ ...prev, price: estimatedPrice }));
      } else {
        alert("Could not estimate price. Try adding more details.");
      }
      setIsEstimating(false);
    };

    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="bg-white shadow-lg rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">New Property Listing</h2>
            <button onClick={() => setView('browse')}><X className="w-6 h-6 text-gray-400" /></button>
          </div>
          <div className="p-6 space-y-6">
            <div className="bg-indigo-50 p-4 rounded-lg flex items-start mb-6">
              <Zap className="w-5 h-5 text-indigo-600 mt-0.5 mr-2 flex-shrink-0" />
              <div className="text-sm text-indigo-800">
                <span className="font-bold">Subscription Active:</span> You are posting under your current plan. <button onClick={() => setView('subscription')} className="underline">Upgrade for more visibility.</button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Title" value={localData.title} onChange={e => setLocalData({...localData, title: e.target.value})} placeholder="Sunny Apartment..." required />
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Price ($/mo)</label>
                <div className="relative rounded-md shadow-sm flex">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                     <DollarSign className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="number"
                    required
                    className="focus:ring-indigo-500 focus:border-indigo-500 block w-full sm:text-sm border-gray-300 rounded-l-md p-2 pl-10 border"
                    placeholder="0.00"
                    value={localData.price}
                    onChange={e => setLocalData({...localData, price: e.target.value})}
                  />
                  <button 
                     type="button"
                     onClick={handleEstimatePrice}
                     disabled={isEstimating}
                     className="inline-flex items-center px-3 rounded-r-md border border-l-0 border-gray-300 bg-gray-50 text-gray-500 text-sm hover:bg-gray-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                     {isEstimating ? <Activity className="w-3 h-3 animate-spin"/> : <Calculator className="w-3 h-3 mr-1"/>}
                     {isEstimating ? '...' : 'Suggest'}
                  </button>
                </div>
              </div>

              <Input label="Location" value={localData.location} onChange={e => setLocalData({...localData, location: e.target.value})} icon={MapPin} required />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select className="block w-full border-gray-300 rounded-md shadow-sm p-2 border" value={localData.type} onChange={e => setLocalData({...localData, type: e.target.value})}>
                  {PROPERTY_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <Input label="Bedrooms/Units" type="number" value={localData.bedrooms} onChange={e => setLocalData({...localData, bedrooms: e.target.value})} />
              <Input label="Bathrooms" type="number" value={localData.bathrooms} onChange={e => setLocalData({...localData, bathrooms: e.target.value})} />
              <Input label="Size (sq ft)" type="number" value={localData.size} onChange={e => setLocalData({...localData, size: e.target.value})} />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                 <label className="block text-sm font-medium text-gray-700">Description</label>
                 <button 
                   type="button"
                   onClick={handleGenerateDescription}
                   disabled={isGenerating}
                   className="text-xs flex items-center text-purple-600 hover:text-purple-700 font-semibold"
                 >
                   {isGenerating ? <Activity className="w-3 h-3 mr-1 animate-spin"/> : <Wand2 className="w-3 h-3 mr-1"/>}
                   {isGenerating ? "Writing..." : "Auto-Write with AI"}
                 </button>
              </div>
              <textarea rows={4} className="w-full border-gray-300 rounded-md shadow-sm p-2 border focus:ring-purple-500 focus:border-purple-500" value={localData.description} onChange={e => setLocalData({...localData, description: e.target.value})} placeholder="Click 'Auto-Write with AI' to generate this instantly..." />
            </div>

            <Input label="Image URL" value={localData.imageUrl} onChange={e => setLocalData({...localData, imageUrl: e.target.value})} placeholder="https://..." />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Amenities</label>
              <div className="flex flex-wrap gap-2">
                {AMENITIES_LIST.map(am => (
                  <button
                    key={am}
                    onClick={() => toggleAmenity(am)}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${localData.amenities.includes(am) ? 'bg-indigo-100 text-indigo-800 border-indigo-200' : 'bg-white text-gray-600 border-gray-200'}`}
                  >
                    {am}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button onClick={() => handleCreateListing(localData)} fullWidth>Publish Listing</Button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const PropertyCard = ({ p }) => (
    <div onClick={() => { setSelectedProperty(p); setView('details'); }} className="bg-white rounded-xl shadow-sm hover:shadow-lg transition-all cursor-pointer overflow-hidden group border border-gray-100">
      <div className="relative h-56">
          <img src={p.imageUrl || "https://via.placeholder.com/400x300"} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"/>
          <div className="absolute top-3 right-3 bg-white/95 px-2 py-1 rounded-md text-xs font-bold shadow-sm">${p.price}/mo</div>
          <div className="absolute bottom-3 left-3 flex gap-2">
            {p.reviews?.length > 0 && <Badge color="yellow" className="shadow-sm">★ {p.rating?.toFixed(1) ?? ''}</Badge>}
            {p.type === 'event' && <Badge color="purple" className="shadow-sm">Event Ready</Badge>}
          </div>
      </div>
      <div className="p-4">
          <div className="flex items-center text-xs text-indigo-600 font-bold uppercase tracking-wider mb-2">
            {PROPERTY_TYPES.find(t=>t.id===p.type)?.label || p.type} • {p.bedrooms} {['commercial','office', 'event'].includes(p.type) ? 'Units' : 'Beds'}
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-1 truncate">{p.title}</h3>
          <div className="flex items-center text-gray-500 text-sm mb-4"><MapPin className="w-3 h-3 mr-1"/> {p.location}</div>
          <div className="flex gap-2 text-xs text-gray-400 border-t pt-3">
            {p.amenities?.slice(0,3).map(a => <span key={a} className="bg-gray-100 px-2 py-1 rounded">{a}</span>)}
            {p.amenities?.length > 3 && <span>+{p.amenities.length - 3} more</span>}
          </div>
      </div>
    </div>
  );

  const PropertyGrid = ({ title, items, icon: Icon }) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-12 animate-fade-in">
        <div className="flex items-center justify-between mb-6 border-b border-gray-200 pb-2">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center">
            {Icon && <Icon className="mr-3 text-indigo-600 w-6 h-6"/>}
            {title}
            <span className="ml-3 text-sm font-normal text-gray-500 bg-gray-100 px-2.5 py-0.5 rounded-full">{items.length}</span>
          </h2>
          <Button variant="ghost" className="text-xs" onClick={() => { setSearchTerm(''); setFilters({...filters, type: 'all'}); }}>View All</Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map(p => <PropertyCard key={p.id} p={p} />)}
        </div>
      </div>
    );
  };

  const CommunityHighlights = () => (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16">
      <h2 className="text-2xl font-bold text-gray-800 mb-8 flex items-center">
        <Heart className="w-6 h-6 mr-2 text-red-500" />
        Trusted by Our Community
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {HAPPY_CLIENTS.map((item, idx) => (
          <div key={idx} className="relative rounded-2xl overflow-hidden group h-80 shadow-lg cursor-pointer">
            <img 
              src={item.image} 
              alt={item.category} 
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex flex-col justify-end p-6 text-white transform transition-all duration-300">
              <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold uppercase tracking-wider mb-3 w-fit border border-white/30">
                {item.category}
              </span>
              <p className="text-lg font-medium leading-snug mb-3 text-gray-100 italic">"{item.quote}"</p>
              <div className="flex items-center mt-2 border-t border-white/20 pt-3">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center mr-3">
                  <User className="w-4 h-4 text-white" />
                </div>
                <span className="text-sm font-semibold text-gray-300">{item.name}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const PropertyDetails = () => {
    if (!selectedProperty) return null;
    const isOwner = user && user.uid === selectedProperty.ownerId;
    const [bookingMode, setBookingMode] = useState(null); 
    const [note, setNote] = useState('');
    const [date, setDate] = useState('');
    const [virtualTour, setVirtualTour] = useState(false);
    
    // AI Chat State
    const [aiQuestion, setAiQuestion] = useState("");
    const [aiResponse, setAiResponse] = useState(null);
    const [isAskingAi, setIsAskingAi] = useState(false);

    const handleAskAI = async () => {
      if (!aiQuestion.trim()) return;
      setIsAskingAi(true);
      
      const prompt = `You are a helpful real estate assistant for 'CadeSpace'. \n      User Question: "${aiQuestion}"\n      \n      Answer based ONLY on the following property details:\n      Title: ${selectedProperty.title}\n      Type: ${selectedProperty.type}\n      Location: ${selectedProperty.location}\n      Price: $${selectedProperty.price}\n      Bedrooms: ${selectedProperty.bedrooms}\n      Bathrooms: ${selectedProperty.bathrooms}\n      Size: ${selectedProperty.size} sqft\n      Description: ${selectedProperty.description}\n      Amenities: ${selectedProperty.amenities?.join(', ')}\n      \n      Keep the answer helpful, friendly, and concise.`;

      const response = await callGemini(prompt);
      setAiResponse(response);
      setIsAskingAi(false);
    };

    return (
      <div className="max-w-6xl mx-auto px-4 py-6">
        <button onClick={() => setView('browse')} className="mb-4 text-sm text-gray-500 hover:text-indigo-600 flex items-center">← Back</button>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl overflow-hidden shadow-sm relative group">
              {virtualTour ? (
                <div className="h-96 bg-gray-900 flex items-center justify-center text-white relative">
                   <p>360° Virtual Tour Simulation</p>
                   <button onClick={() => setVirtualTour(false)} className="absolute top-4 right-4 bg-black/50 px-3 py-1 rounded text-sm">Close Tour</button>
                   <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20"><Activity className="w-32 h-32 animate-spin-slow" /></div>
                </div>
              ) : (
                <div className="h-96 relative">
                  <img src={selectedProperty.imageUrl || "https://via.placeholder.com/800x600"} className="w-full h-full object-cover" />
                  <div className="absolute bottom-4 right-4 flex space-x-2">
                    <button onClick={() => setVirtualTour(true)} className="bg-white/90 text-gray-900 px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center hover:bg-white"><Video className="w-4 h-4 mr-2"/>Virtual Tour</button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm">
              <div className="flex justify-between items-start mb-4">
                <div>
                   <h1 className="text-2xl font-bold text-gray-900">{selectedProperty.title}</h1>
                   <div className="flex items-center text-gray-500 mt-1"><MapPin className="w-4 h-4 mr-1"/>{selectedProperty.location}</div>
                </div>
                <div className="text-right">
                   <div className="text-2xl font-bold text-indigo-600">${selectedProperty.price}</div>
                   <div className="text-sm text-gray-500">per month</div>
                </div>
              </div>
              
              <div className="flex space-x-6 py-4 border-t border-b border-gray-100 mb-6">
                <div className="flex items-center"><Bed className="w-5 h-5 text-gray-400 mr-2"/> <span className="font-medium">{selectedProperty.bedrooms} {['commercial','office', 'event'].includes(selectedProperty.type) ? 'Units' : 'Beds'}</span></div>
                <div className="flex items-center"><User className="w-5 h-5 text-gray-400 mr-2"/> <span className="font-medium">{selectedProperty.bathrooms || 1} Baths</span></div>
                <div className="flex items-center"><Home className="w-5 h-5 text-gray-400 mr-2"/> <span className="font-medium">{selectedProperty.size || 'N/A'} sq ft</span></div>
                <div className="flex items-center"><Star className="w-5 h-5 text-yellow-400 mr-2"/> <span className="font-medium">{selectedProperty.rating ? selectedProperty.rating.toFixed(1) : 'New'}</span></div>
              </div>

              <h3 className="font-semibold text-lg mb-2">Description</h3>
              <p className="text-gray-600 leading-relaxed mb-6">{selectedProperty.description}</p>

              <h3 className="font-semibold text-lg mb-2">Amenities</h3>
              <div className="flex flex-wrap gap-2 mb-8">
                {selectedProperty.amenities && selectedProperty.amenities.map(am => (
                   <span key={am} className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs">{am}</span>
                ))}
              </div>

              {/* AI Chat Section */}
              <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-5 mb-8 border border-purple-100">
                <div className="flex items-center mb-3">
                  <Bot className="w-5 h-5 text-purple-600 mr-2" />
                  <h3 className="font-bold text-gray-900">Ask AI about this property</h3>
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    className="flex-1 text-sm rounded-md border-gray-300 shadow-sm focus:border-purple-500 focus:ring-purple-500 p-2 border"
                    placeholder="e.g., Is this place good for pets? How about parking?"
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAskAI()}
                  />
                  <Button variant="ai" onClick={handleAskAI} disabled={isAskingAi}>
                    {isAskingAi ? 'Thinking...' : 'Ask'}
                  </Button>
                </div>
                {aiResponse && (
                  <div className="mt-3 bg-white p-3 rounded-lg text-sm text-gray-700 shadow-sm border border-purple-100 animate-fade-in">
                    <span className="font-bold text-purple-600">AI Assistant:</span> {aiResponse}
                  </div>
                )}
              </div>

              <div className="border-t pt-6">
                 <h3 className="font-semibold text-lg mb-4">Reviews</h3>
                 <div className="space-y-4">
                    {selectedProperty.reviews && selectedProperty.reviews.length > 0 ? (
                      selectedProperty.reviews.map((rev, i) => (
                        <div key={i} className="bg-gray-50 p-3 rounded-lg">
                          <div className="flex items-center mb-1">
                             {[...Array(5)].map((_, idx) => (
                               <Star key={idx} className={`w-3 h-3 ${idx < rev.rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} />
                             ))}
                             <span className="text-xs text-gray-400 ml-2">{new Date(rev.date).toLocaleDateString()}</span>
                          </div>
                          <p className="text-sm text-gray-700">{rev.comment}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-400 italic text-sm">No reviews yet.</p>
                    )}
                 </div>
                 {!isOwner && (
                   <div className="mt-4 p-4 bg-indigo-50 rounded-lg">
                      <p className="text-xs font-bold text-indigo-800 mb-2">Leave a Review</p>
                      <div className="flex gap-2 mb-2">
                        {[1,2,3,4,5].map(star => <button key={star} onClick={() => handleAddReview(star, "Great place!")} className="text-indigo-400 hover:text-indigo-600"><Star className="w-4 h-4"/></button>)}
                      </div>
                      <p className="text-xs text-indigo-600">Click a star to quick-rate</p>
                   </div>
                 )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 sticky top-24">
              {!isOwner ? (
                <>
                  <div className="space-y-3">
                     <Button fullWidth onClick={() => setBookingMode('viewing')} icon={Eye}>Schedule Viewing</Button>
                     <Button fullWidth variant="success" onClick={() => setBookingMode('apply')} icon={FileText}>Apply Now</Button>
                     <Button fullWidth variant="secondary" onClick={() => setBookingMode('maintenance')} icon={Wrench}>Report Issue</Button>
                  </div>
                  
                  {bookingMode && (
                    <div className="mt-6 pt-6 border-t animate-fade-in">
                       <h4 className="font-bold text-gray-800 mb-2 capitalize">{bookingMode} Form</h4>
                       {bookingMode !== 'maintenance' && (
                         <Input type="date" label="Preferred Date" value={date} onChange={e => setDate(e.target.value)} />
                       )}
                       <textarea 
                          className="w-full border-gray-300 rounded-md shadow-sm p-2 border mb-3 text-sm" 
                          rows={3}
                          placeholder={bookingMode === 'maintenance' ? "Describe the issue..." : "Add a note..."}
                          value={note}
                          onChange={e => setNote(e.target.value)}
                       />
                       <div className="flex gap-2">
                          <Button 
                             fullWidth 
                             onClick={() => bookingMode === 'maintenance' 
                               ? handleMaintenanceRequest(note, note, 'medium') 
                               : handleBooking(bookingMode, date, note)
                             }
                          >
                            Submit
                          </Button>
                          <Button variant="ghost" onClick={() => setBookingMode(null)}>Cancel</Button>
                       </div>
                    </div>
                  )}

                  <div className="mt-6 pt-6 border-t">
                    <div className="flex items-center justify-between text-sm text-gray-500 mb-2">
                      <span>Rent</span>
                      <span className="font-medium text-gray-900">${selectedProperty.price}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-500 mb-2">
                      <span>Service Fee</span>
                      <span className="font-medium text-gray-900">$50</span>
                    </div>
                    <div className="flex items-center justify-between text-base font-bold text-gray-900 mt-2 pt-2 border-t border-dashed">
                      <span>Total</span>
                      <span>${Number(selectedProperty.price || 0) + 50}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                   <p className="text-gray-600 mb-4">You own this property.</p>
                   <Button variant="danger" fullWidth onClick={async () => {
                      if(confirm('Delete listing?')) {
                        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'properties', selectedProperty.id));
                        setView('browse');
                      }
                   }}>Remove Listing</Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const Dashboard = () => {
    // Filter data based on active role
    const relevantBookings = useMemo(() => {
      return myBookings.filter(b => userMode === 'landlord' ? b.ownerId === user.uid : b.tenantId === user.uid);
    }, [myBookings, userMode]);

    const relevantMaintenance = useMemo(() => {
       return myMaintenance.filter(m => userMode === 'landlord' ? m.ownerId === user.uid : m.tenantId === user.uid);
    }, [myMaintenance, userMode]);

    const myProperties = useMemo(() => properties.filter(p => p.ownerId === user.uid), [properties]);

    return (
       <div className="max-w-7xl mx-auto px-4 py-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">{userMode === 'landlord' ? 'Landlord Dashboard' : 'Tenant Dashboard'}</h1>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Activity className="w-5 h-5 mr-2 text-indigo-500"/>Overview</h3>
                <div className="space-y-4">
                   <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg">
                      <span className="text-gray-600">Pending Requests</span>
                      <Badge color="yellow">{relevantBookings.length}</Badge>
                   </div>
                   <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg">
                      <span className="text-gray-600">Open Issues</span>
                      <Badge color="red">{relevantMaintenance.length}</Badge>
                   </div>
                   {userMode === 'landlord' && (
                     <div className="flex justify-between items-center bg-gray-50 p-3 rounded-lg">
                        <span className="text-gray-600">Active Listings</span>
                        <Badge color="green">{myProperties.length}</Badge>
                     </div>
                   )}
                </div>
             </div>

             <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:col-span-2">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Calendar className="w-5 h-5 mr-2 text-indigo-500"/>{userMode === 'landlord' ? 'Applications Received' : 'My Applications'}</h3>
                <div className="overflow-hidden">
                   {relevantBookings.length > 0 ? (
                      <div className="space-y-3">
                         {relevantBookings.map(b => (
                            <div key={b.id} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg border border-gray-100 transition-colors">
                               <div>
                                  <p className="font-medium text-gray-900">{b.propertyTitle}</p>
                                  <p className="text-xs text-gray-500 capitalize">{b.type} • {b.date || 'No Date'}</p>
                                </div>
                               <Badge color={b.status === 'pending' ? 'yellow' : 'green'}>{b.status}</Badge>
                            </div>
                         ))}
                      </div>
                   ) : <p className="text-gray-400 text-sm">No bookings found.</p>}
                </div>
             </div>

             <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 lg:col-span-3">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center"><Wrench className="w-5 h-5 mr-2 text-indigo-500"/>Maintenance Requests</h3>
                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {relevantMaintenance.map(m => (
                       <div key={m.id} className="border border-gray-200 p-4 rounded-lg bg-gray-50">
                          <div className="flex justify-between mb-2">
                             <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">{m.priority} Priority</span>
                             <span className="text-xs text-gray-400">{new Date(m.createdAt?.seconds * 1000).toLocaleDateString()}</span>
                          </div>
                          <h4 className="font-medium text-gray-900 mb-1">{m.subject}</h4>
                          <p className="text-sm text-gray-600 mb-3">{m.description}</p>
                          <div className="flex justify-between items-center border-t border-gray-200 pt-2">
                             <span className="text-xs text-gray-500">{m.propertyTitle}</span>
                             <Badge color={m.status === 'open' ? 'red' : 'green'}>{m.status}</Badge>
                          </div>
                       </div>
                    ))}
                    {relevantMaintenance.length === 0 && <p className="text-gray-400 text-sm col-span-3">No active maintenance requests.</p>}
                 </div>
             </div>
             
             <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 text-white p-6 rounded-xl shadow-lg border border-indigo-500">
                <h3 className="text-lg font-semibold mb-4 flex items-center"><CreditCard className="w-5 h-5 mr-2"/>Payments</h3>
                <div className="text-center py-6">
                   <p className="text-indigo-200 text-sm mb-1">Total Due This Month</p>
                   <p className="text-4xl font-bold mb-6">$0.00</p>
                   <Button variant="secondary" className="w-full text-indigo-700">Manage Payments</Button>
                </div>
             </div>
          </div>
       </div>
    );
  };

  const FilterBar = () => {
    const [isThinking, setIsThinking] = useState(false);
    const [aiQuery, setAiQuery] = useState('');

    const handleSmartSearch = async () => {
       if (!aiQuery.trim()) return;
       setIsThinking(true);
       
       const prompt = `Extract search filters from this real estate query: "${aiQuery}".\n       Return a JSON object with these keys (use null if not mentioned):\n       - type: 'apartment', 'house', 'room', 'commercial', 'office', 'event' (or 'all' if unsure)\n       - minPrice: number\n       - maxPrice: number\n       - beds: number (or 'any')\n       - petFriendly: boolean\n       - furnished: boolean\n       \n       Example output: {"type": "apartment", "maxPrice": 2000, "beds": 2, "petFriendly": true}\n       `;
       
       try {
         const resultText = await callGemini(prompt);
         if (!resultText) {
           setIsThinking(false);
           alert("AI service unavailable. Try manual filtering.");
           return;
         }
         // Basic cleanup to find JSON in response
         const jsonMatch = resultText.match(/\{[\s\S]*\}/);
         if (jsonMatch) {
            const extractedFilters = JSON.parse(jsonMatch[0]);
            setFilters(prev => ({
              ...prev,
              ...extractedFilters,
              // Fallback to defaults if null/undefined in AI response, but keep current state if not specified
              type: extractedFilters.type || prev.type,
              minPrice: (extractedFilters.minPrice != null) ? String(extractedFilters.minPrice) : prev.minPrice,
              maxPrice: (extractedFilters.maxPrice != null) ? String(extractedFilters.maxPrice) : prev.maxPrice,
              beds: extractedFilters.beds || prev.beds,
              petFriendly: extractedFilters.petFriendly ?? prev.petFriendly,
              furnished: extractedFilters.furnished ?? prev.furnished
            }));
            if (extractedFilters.type) setShowFilters(true); // Auto-show filters to indicate success
         }
       } catch (e) {
         console.error("AI Search Failed", e);
         alert("Couldn't understand that search. Try manually filtering.");
       }
       setIsThinking(false);
    };

    return (
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
            {/* AI Smart Search Bar */}
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-lg blur opacity-25 group-hover:opacity-50 transition duration-1000"></div>
              <div className="relative flex">
                 <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Sparkles className={`h-5 w-5 ${isThinking ? 'text-purple-500 animate-pulse' : 'text-gray-400'}`} />
                 </div>
                 <input 
                    type="text" 
                    className="block w-full pl-10 pr-20 py-3 border border-gray-200 rounded-lg leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-0 sm:text-sm" 
                    placeholder="Try '2 bed apartment downtown under $2000 with pets'..." 
                    value={aiQuery}
                    onChange={e => setAiQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSmartSearch()}
                 />
                 <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                    <button 
                      onClick={handleSmartSearch}
                      disabled={isThinking}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors"
                    >
                       {isThinking ? 'Searching...' : 'AI Search'}
                    </button>
                 </div>
              </div>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-grow">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"><Search className="h-5 w-5 text-gray-400" /></div>
                <input type="text" className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:text-sm" placeholder="Search by location or keywords..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/>
              </div>
              <Button variant="secondary" onClick={() => setShowFilters(!showFilters)} icon={Filter}>Filters</Button>
            </div>
            
            {showFilters && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 animate-fade-in-down bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <select className="border-gray-300 rounded-md shadow-sm p-2 text-sm" value={filters.type} onChange={e => setFilters({...filters, type: e.target.value})}>
                    <option value="all">All Types</option>
                    {PROPERTY_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                  <select className="border-gray-300 rounded-md shadow-sm p-2 text-sm" value={filters.beds} onChange={e => setFilters({...filters, beds: e.target.value})}>
                    <option value="any">Any Bedrooms</option>
                    <option value="1">1+ Bedroom</option>
                    <option value="2">2+ Bedrooms</option>
                    <option value="3">3+ Bedrooms</option>
                  </select>
                  <div className="flex gap-2 items-center">
                    <input type="number" placeholder="Min $" className="w-full border-gray-300 rounded-md shadow-sm p-2 text-sm" value={filters.minPrice} onChange={e => setFilters({...filters, minPrice: e.target.value})}/>
                    <span className="text-gray-400">-</span>
                    <input type="number" placeholder="Max $" className="w-full border-gray-300 rounded-md shadow-sm p-2 text-sm" value={filters.maxPrice} onChange={e => setFilters({...filters, maxPrice: e.target.value})}/>
                  </div>
                  <div className="flex gap-4 items-center pl-2">
                    <label className="flex items-center text-sm text-gray-600">
                        <input type="checkbox" className="mr-2 rounded text-indigo-600" checked={filters.petFriendly} onChange={e => setFilters({...filters, petFriendly: e.target.checked})} />
                        Pets
                    </label>
                    <label className="flex items-center text-sm text-gray-600">
                        <input type="checkbox" className="mr-2 rounded text-indigo-600" checked={filters.furnished} onChange={e => setFilters({...filters, furnished: e.target.checked})} />
                        Furnished
                    </label>
                  </div>
              </div>
            )}
        </div>
      </div>
    );
  };

  // --- Main Render ---
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-gray-50"><Activity className="w-8 h-8 text-indigo-600 animate-spin"/></div>;

  if (view === 'auth') {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900 pb-20">
      <Navbar />

      {view === 'browse' && (
        <>
          <div className="bg-indigo-700 py-12 px-4 mb-6 text-center text-white">
            <h1 className="text-4xl font-extrabold mb-4">Find your sanctuary</h1>
            <p className="text-indigo-100 text-lg">Search hundreds of listings with virtual tours and instant booking.</p>
          </div>
          
          <CommunityHighlights />

          <FilterBar />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
            <h2 className="text-lg font-bold text-gray-800 mb-4">{filteredProperties.length} Properties Found</h2>
            {filteredProperties.length === 0 ? (
               <div className="text-center py-20 text-gray-500">No properties match your filters.</div>
            ) : (
              <>
                <PropertyGrid title="Residential Listings" items={residentialProps} icon={Home} />
                <PropertyGrid title="Commercial & Retail" items={commercialProps} icon={Briefcase} />
                <PropertyGrid title="Event Spaces" items={eventProps} icon={Calendar} />
              </>
            )}
          </div>
        </>
      )}

      {view === 'create' && <CreateListingForm />}
      {view === 'details' && <PropertyDetails />}
      {view === 'dashboard' && <Dashboard />}
      {view === 'subscription' && <SubscriptionPlans />}

    </div>
  );
}

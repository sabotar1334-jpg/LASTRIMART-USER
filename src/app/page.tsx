'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useCartStore } from '@/store/cart';

import { 
  Search, X, Plus, Minus, ShoppingBasket, 
  MapPin, Phone, Share2, ChevronLeft, ChevronRight,
  Store, MessageCircle, CheckCircle, Loader2, Crosshair,
  Star, ShoppingBag, Gamepad2, Coins
} from 'lucide-react';

// Types
interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice: number | null;
  category: string;
  description: string | null;
  imageUrl1: string | null;
  imageUrl2: string | null;
  imageUrl3: string | null;
  stock?: number;
}

interface OperationalSetting {
  isOpen: boolean;
  messages: string[];
  schedule: Record<string, { enabled: boolean; open: string; close: string }>;
}

interface DeliveryZone {
  coordinates: [number, number][];
}

// Format currency - memoized to avoid recalculation
const formatIDR = (num: number) => 
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num);

// Convert Google Drive URL to direct image URL - memoized helper
const convertGoogleDriveUrl = (url: string | null | undefined): string => {
  if (!url) return '';
  
  // Check if it's a Google Drive URL
  const googleDrivePatterns = [
    // Pattern: https://drive.google.com/file/d/{FILE_ID}/view?usp=sharing
    /https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    // Pattern: https://drive.google.com/open?id={FILE_ID}
    /https?:\/\/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    // Pattern: https://drive.google.com/uc?id={FILE_ID}
    /https?:\/\/drive\.google\.com\/uc\?id=([a-zA-Z0-9_-]+)/,
    // Pattern: https://drive.google.com/uc?export=download&id={FILE_ID}
    /https?:\/\/drive\.google\.com\/uc\?export=download&id=([a-zA-Z0-9_-]+)/,
  ];
  
  for (const pattern of googleDrivePatterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      // Use our API route to fetch the image (avoids CORS issues)
      return `/api/image?url=${encodeURIComponent(url)}`;
    }
  }
  
  // Return original URL if not a Google Drive link
  return url;
};

// Convert ImgBB page URL to direct image URL - memoized helper
const convertImgBBUrl = (url: string | null | undefined): string => {
  if (!url) return '';
  
  // Already a direct link to i.ibb.co
  if (url.includes('i.ibb.co')) {
    return url;
  }
  
  // Convert ibb.co page link to direct image link
  // Pattern: https://ibb.co/{ID} or https://ibb.co.com/{ID}
  const imgBBPagePattern = /https?:\/\/(?:www\.)?ibb\.co(?:\.com)?\/([a-zA-Z0-9]+)/;
  const match = url.match(imgBBPagePattern);
  
  if (match && match[1]) {
    // We can't directly convert without knowing the filename, so use API route
    return `/api/image?url=${encodeURIComponent(url)}`;
  }
  
  return url;
};

// Get image URL with Google Drive and ImgBB conversion
const getImageUrl = (url: string | null | undefined, fallback?: string): string => {
  if (!url) return fallback || '';
  
  // Try Google Drive conversion first
  const googleDriveUrl = convertGoogleDriveUrl(url);
  if (googleDriveUrl !== url) return googleDriveUrl;
  
  // Try ImgBB conversion
  const imgBBUrl = convertImgBBUrl(url);
  if (imgBBUrl !== url) return imgBBUrl;
  
  // Return original URL if no conversion needed
  return url;
};

function LastriMart() {
  const searchParams = useSearchParams();
  const router = useRouter();

  
  // State
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [operational, setOperational] = useState<OperationalSetting | null>(null);
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStoreClosed, setIsStoreClosed] = useState(false);
  const [closedMessages, setClosedMessages] = useState<string[]>([]);
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
  
  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [currentFilter, setCurrentFilter] = useState<string | null>(null);
  const [sortType, setSortType] = useState<'random' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc'>('random');
  const [displayList, setDisplayList] = useState<Product[]>([]);
  const [itemsRendered, setItemsRendered] = useState(0);
  const ITEMS_PER_LOAD = 12;
  
  // Header messages
  const headerMessages = ['Belanja Hemat!', 'Pengiriman Cepat', 'Kualitas Terbaik'];
  const [headerIndex, setHeaderIndex] = useState(0);
  
  // Modals
  const [showSortModal, setShowSortModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [showCartModal, setShowCartModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  
  // Product detail with swipe
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedQty, setSelectedQty] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const touchStartX = useRef(0);
  const touchEndX = useRef(0);
  
  // Checkout
  const [customerName, setCustomerName] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<'searching' | 'valid' | 'invalid' | 'error'>('searching');
  const [isProcessing, setIsProcessing] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const polygonRef = useRef<L.Polygon | null>(null);
  
  // Banner carousel
  const [bannerIndex, setBannerIndex] = useState(0);
  const bannerRef = useRef<HTMLDivElement>(null);
  
  // News slideshow
  interface NewsItem {
    title: string;
    excerpt: string;
    url: string;
    image: string;
    date: string;
    source: string;
  }
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [newsIndex, setNewsIndex] = useState(0);
  const [newsLoading, setNewsLoading] = useState(true);
  
  // Cart store
  const { items: cartItems, addItem, removeItem, updateQty, getTotal, getTotalItems, clearCart } = useCartStore();
  
  // Toast - memoized to avoid recreation on each render
  const [toast, setToast] = useState('');
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);
  
  // Current time
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Fetch initial data
  useEffect(() => {
    const fetchData = async () => {
      try {
        await fetch('/api/seed');
        
        const [productsRes, categoriesRes, operationalRes, deliveryRes] = await Promise.all([
          fetch('/api/products'),
          fetch('/api/categories'),
          fetch('/api/operational'),
          fetch('/api/delivery-zone'),
        ]);
        
        const productsData = await productsRes.json();
        const categoriesData = await categoriesRes.json();
        const operationalData = await operationalRes.json();
        const deliveryData = await deliveryRes.json();
        
        setProducts(productsData);
        setCategories(categoriesData);
        setOperational(operationalData);
        setDeliveryZone(deliveryData);
        
        const shuffled = [...productsData].sort(() => Math.random() - 0.5);
        setDisplayList(shuffled);
        setItemsRendered(ITEMS_PER_LOAD);
        
        // Check URL for product ID to auto-open
        const productId = searchParams.get('product');
        if (productId) {
          const product = productsData.find((p: Product) => p.id === productId);
          if (product) {
            setSelectedProduct(product);
            setSelectedQty(1);
            setCurrentImageIndex(0);
            setShowProductModal(true);
          }
        }
        
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchData();
  }, [searchParams]);
  
  // Fetch news from portal
  useEffect(() => {
    const fetchNews = async () => {
      try {
        setNewsLoading(true);
        const res = await fetch('/api/news');
        const data = await res.json();
        if (data.success && data.data) {
          setNewsItems(data.data);
        }
      } catch (error) {
        console.error('Error fetching news:', error);
      } finally {
        setNewsLoading(false);
      }
    };
    
    fetchNews();
  }, []);
  
  // Update time
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  
  // Check operational status
  useEffect(() => {
    if (!operational) return;
    
    const checkStatus = () => {
      if (operational.isOpen === false) {
        setIsStoreClosed(true);
        setClosedMessages(operational.messages || ['SEDANG MAINTENANCE.']);
        return;
      }
      
      const daysMap = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
      const now = new Date();
      const todayKey = daysMap[now.getDay()];
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const todaySchedule = operational.schedule?.[todayKey];
      
      if (todaySchedule) {
        if (todaySchedule.enabled === false) {
          setIsStoreClosed(true);
          setClosedMessages(['HARI INI LIBUR']);
        } else {
          const [openH, openM] = todaySchedule.open.split(':').map(Number);
          const [closeH, closeM] = todaySchedule.close.split(':').map(Number);
          const openMin = openH * 60 + openM;
          const closeMin = closeH * 60 + closeM;
          
          if (currentMinutes < openMin) {
            setIsStoreClosed(true);
            setClosedMessages(['BELUM BUKA', `BUKA JAM ${todaySchedule.open}`]);
          } else if (currentMinutes > closeMin) {
            setIsStoreClosed(true);
            setClosedMessages(['SUDAH TUTUP', `BUKA LAGI BESOK ${todaySchedule.open}`]);
          } else {
            setIsStoreClosed(false);
          }
        }
      }
    };
    
    checkStatus();
    const interval = setInterval(checkStatus, 60000);
    return () => clearInterval(interval);
  }, [operational]);
  
  // Cycle closed messages
  useEffect(() => {
    if (!isStoreClosed || closedMessages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentMessageIndex((prev) => (prev + 1) % closedMessages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [isStoreClosed, closedMessages]);
  
  // Cycle header messages
  useEffect(() => {
    const interval = setInterval(() => {
      setHeaderIndex((prev) => (prev + 1) % headerMessages.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);
  
  // Auto-scroll banner
  useEffect(() => {
    if (categories.length <= 1) return;
    const interval = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % (categories.length + 1));
    }, 5000);
    return () => clearInterval(interval);
  }, [categories]);
  
  // Auto-scroll news
  useEffect(() => {
    if (newsItems.length <= 1) return;
    const interval = setInterval(() => {
      setNewsIndex((prev) => (prev + 1) % newsItems.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [newsItems]);
  
  // Filter and search logic
  useEffect(() => {
    let filtered = [...products];
    
    if (searchQuery) {
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    if (currentFilter) {
      if (currentFilter === 'Promo') {
        filtered = filtered.filter(p => p.originalPrice && p.originalPrice > p.price);
      } else {
        filtered = filtered.filter(p => p.category === currentFilter);
      }
    }
    
    // Sort based on sort type
    if (sortType === 'price_asc') {
      filtered.sort((a, b) => a.price - b.price);
    } else if (sortType === 'price_desc') {
      filtered.sort((a, b) => b.price - a.price);
    } else if (sortType === 'name_asc') {
      // Sort alphabetically A-Z
      filtered.sort((a, b) => a.name.localeCompare(b.name, 'id-ID', { sensitivity: 'base' }));
    } else if (sortType === 'name_desc') {
      // Sort alphabetically Z-A
      filtered.sort((a, b) => b.name.localeCompare(a.name, 'id-ID', { sensitivity: 'base' }));
    } else if (searchQuery || currentFilter) {
      // When searching or filtering, sort by relevance then alphabetically
      filtered.sort((a, b) => {
        // If searching, prioritize exact match at start of name
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          const aStartsWith = a.name.toLowerCase().startsWith(query);
          const bStartsWith = b.name.toLowerCase().startsWith(query);
          const aContains = a.name.toLowerCase().includes(query);
          const bContains = b.name.toLowerCase().includes(query);
          
          // Exact start match comes first
          if (aStartsWith && !bStartsWith) return -1;
          if (!aStartsWith && bStartsWith) return 1;
          
          // Contains match comes next
          if (aContains && !bContains) return -1;
          if (!aContains && bContains) return 1;
        }
        
        // Then sort alphabetically
        return a.name.localeCompare(b.name, 'id-ID', { sensitivity: 'base' });
      });
    } else {
      // Default: random order
      filtered.sort(() => Math.random() - 0.5);
    }
    
    setDisplayList(filtered);
    setItemsRendered(ITEMS_PER_LOAD);
  }, [searchQuery, currentFilter, sortType, products]);
  
  // Handlers - memoized to prevent unnecessary re-renders
  const handleFilterCategory = useCallback((category: string) => {
    setCurrentFilter(category);
    setSearchQuery('');
  }, []);
  
  const handleSort = useCallback((type: 'random' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc') => {
    setSortType(type);
    setShowSortModal(false);
  }, []);
  
  const handleOpenProduct = useCallback((product: Product) => {
    setSelectedProduct(product);
    setSelectedQty(1);
    setCurrentImageIndex(0);
    setShowProductModal(true);
    // Update URL with product ID
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.id);
    router.push(url.pathname + url.search, { scroll: false });
  }, [router]);
  
  // Handle product share
  const handleProductShare = useCallback(async () => {
    if (!selectedProduct) return;
    
    const productUrl = `${window.location.origin}?product=${selectedProduct.id}`;
    const shareData = {
      title: `${selectedProduct.name} - LastriMart`,
      text: `Lihat ${selectedProduct.name} di LastriMart! Hanya ${formatIDR(selectedProduct.price)}`,
      url: productUrl,
    };
    
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(productUrl);
      showToast('Link produk disalin!');
    }
  }, [selectedProduct, showToast]);
  
  // Close product modal and clear URL param
  const handleCloseProductModal = useCallback(() => {
    setShowProductModal(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('product');
    router.push(url.pathname + url.search, { scroll: false });
  }, [router]);
  
  // Product image swipe handlers
  const getProductImages = useCallback(() => {
    if (!selectedProduct) return [];
    return [
      selectedProduct.imageUrl1,
      selectedProduct.imageUrl2,
      selectedProduct.imageUrl3
    ].filter(Boolean).map(url => getImageUrl(url)) as string[];
  }, [selectedProduct]);
  
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  
  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };
  
  const handleTouchEnd = () => {
    const images = getProductImages();
    if (images.length <= 1) return;
    
    const diff = touchStartX.current - touchEndX.current;
    const threshold = 50;
    
    if (Math.abs(diff) > threshold) {
      if (diff > 0) {
        setCurrentImageIndex((prev) => (prev + 1) % images.length);
      } else {
        setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    }
  };
  
  const handleAddToCart = () => {
    if (!selectedProduct) return;
    addItem({
      id: selectedProduct.id,
      name: selectedProduct.name,
      price: selectedProduct.price,
      originalPrice: selectedProduct.originalPrice,
      category: selectedProduct.category,
      description: selectedProduct.description,
      imageUrl1: selectedProduct.imageUrl1,
    }, selectedQty);
    setShowProductModal(false);
    showToast('Ditambahkan ke keranjang!');
  };
  
  const handleCheckout = () => {
    setShowCartModal(false);
    setShowLocationModal(true);
    setSelectedLocation(null);
    setLocationStatus('searching');
    setMapLoaded(false);
  };
  
  // Initialize Leaflet map
  const initMap = useCallback(async () => {
    if (!mapRef.current || mapLoaded || !deliveryZone) return;
    
    try {
      const L = (await import('leaflet')).default;
      
      // Custom arcade-style marker icon
      const customIcon = L.divIcon({
        className: 'arcade-marker',
        html: `
          <div style="
            width: 40px;
            height: 40px;
            position: relative;
          ">
            <div style="
              width: 40px;
              height: 40px;
              background: linear-gradient(135deg, #ff6b35 0%, #f7931e 100%);
              border-radius: 50% 50% 50% 0;
              transform: rotate(-45deg);
              border: 3px solid #fff;
              box-shadow: 0 0 20px rgba(255, 107, 53, 0.6);
              display: flex;
              align-items: center;
              justify-content: center;
            ">
              <div style="
                width: 14px;
                height: 14px;
                background: #fff;
                border-radius: 50%;
                transform: rotate(45deg);
              "></div>
            </div>
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40],
      });
      
      const coords = deliveryZone.coordinates;
      const center: [number, number] = coords.length > 0 
        ? [coords.reduce((sum, c) => sum + c[0], 0) / coords.length, coords.reduce((sum, c) => sum + c[1], 0) / coords.length]
        : [-6.47, 106.88];
      
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
      }
      
      const map = L.map(mapRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
      }).setView(center, 13);
      
      // Modern light map tiles (CartoDB Positron)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);
      
      // Add delivery zone polygon with arcade neon styling
      if (coords.length > 0) {
        const polygonCoords: [number, number][] = coords.map(c => [c[0], c[1]]);
        
        // Outer glow effect
        const glowPolygon = L.polygon(polygonCoords, {
          color: '#ff6b35',
          fillColor: '#ff6b35',
          fillOpacity: 0,
          weight: 8,
          opacity: 0.4,
        }).addTo(map);
        
        // Main polygon
        const polygon = L.polygon(polygonCoords, {
          color: '#ff6b35',
          fillColor: '#f7931e',
          fillOpacity: 0.2,
          weight: 3,
          opacity: 1,
          dashArray: '0',
          lineCap: 'round',
          lineJoin: 'round',
        }).addTo(map);
        
        polygonRef.current = polygon;
        
        // Add pulsing circle at center
        const centerLat = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
        const centerLng = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;
        
        L.circleMarker([centerLat, centerLng], {
          radius: 8,
          fillColor: '#ff6b35',
          color: '#fff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.8,
        }).addTo(map);
        
        map.fitBounds(polygon.getBounds(), { padding: [30, 30] });
      }
      
      // Store custom icon for later use
      (map as unknown as Record<string, unknown>).customIcon = customIcon;
      
      leafletMapRef.current = map;
      setMapLoaded(true);
    } catch (error) {
      console.error('Error initializing map:', error);
    }
  }, [deliveryZone, mapLoaded]);
  
  // Initialize map when location modal opens
  useEffect(() => {
    if (showLocationModal && !mapLoaded) {
      setTimeout(() => {
        initMap();
      }, 300);
    }
  }, [showLocationModal, mapLoaded, initMap]);
  
  const handleAutoDetectLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('error');
      return;
    }
    setLocationStatus('searching');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        updateMapMarker(latitude, longitude);
      },
      () => setLocationStatus('error'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };
  
  const updateMapMarker = async (lat: number, lng: number) => {
    setSelectedLocation({ lat, lng });
    
    try {
      const L = (await import('leaflet')).default;
      
      if (leafletMapRef.current) {
        if (markerRef.current) {
          markerRef.current.remove();
        }
        
        // Custom arcade-style marker icon
        const customIcon = L.divIcon({
          className: 'arcade-marker',
          html: `
            <div style="
              width: 44px;
              height: 44px;
              position: relative;
            ">
              <div style="
                width: 44px;
                height: 44px;
                background: linear-gradient(135deg, #00ff88 0%, #00cc6a 100%);
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                border: 3px solid white;
                box-shadow: 0 0 25px rgba(0, 255, 136, 0.7);
                display: flex;
                align-items: center;
                justify-content: center;
                animation: pulse 2s infinite;
              ">
                <div style="
                  width: 16px;
                  height: 16px;
                  background: white;
                  border-radius: 50%;
                  transform: rotate(45deg);
                "></div>
              </div>
              <style>
                @keyframes pulse {
                  0%, 100% { box-shadow: 0 0 25px rgba(0, 255, 136, 0.7); }
                  50% { box-shadow: 0 0 40px rgba(0, 255, 136, 1); }
                }
              </style>
            </div>
          `,
          iconSize: [44, 44],
          iconAnchor: [22, 44],
          popupAnchor: [0, -44],
        });
        
        const marker = L.marker([lat, lng], { icon: customIcon }).addTo(leafletMapRef.current);
        markerRef.current = marker;
        leafletMapRef.current.setView([lat, lng], 15);
      }
    } catch (error) {
      console.error('Error updating marker:', error);
    }
    
    const zone = deliveryZone?.coordinates || [];
    if (zone.length === 0) {
      setLocationStatus('valid');
      return;
    }
    const inside = isPointInPolygon([lat, lng], zone);
    setLocationStatus(inside ? 'valid' : 'invalid');
  };
  
  const isPointInPolygon = (point: number[], vs: number[][]) => {
    const x = point[1], y = point[0];
    let inside = false;
    for (let i = 0, j = vs.length - 1; i < vs.length; j = i++) {
      const xi = vs[i][1], yi = vs[i][0];
      const xj = vs[j][1], yj = vs[j][0];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  };
  
  const handleConfirmLocation = () => {
    setShowLocationModal(false);
    setShowCheckoutModal(true);
  };
  
  const handleProcessCheckout = () => {
    if (!customerName.trim()) return;
    if (!selectedLocation) return;
    
    setIsProcessing(true);
    
    let itemsText = '';
    cartItems.forEach((item, index) => {
      const subtotal = item.price * item.qty;
      itemsText += `${index + 1}. ${item.name} (x${item.qty}) - ${formatIDR(subtotal)}\n`;
    });
    
    const mapLink = `https://maps.google.com/?q=${selectedLocation.lat},${selectedLocation.lng}`;
    let message = `*PESANAN LASTRI MART*\n\n👤 NAMA: ${customerName}\n`;
    if (customerNote) message += `📝 CATATAN: ${customerNote}\n`;
    message += `----------------------\n📍 LOKASI:\n${mapLink}\n\n*DETAIL PESANAN:*\n${itemsText}----------------------\n*TOTAL BAYAR: ${formatIDR(getTotal())}*\n\nMohon diproses ya.`;
    
    const encoded = encodeURIComponent(message);
    const waUrl = `https://wa.me/6285157142202?text=${encoded}`;
    
    setTimeout(() => {
      window.open(waUrl, '_blank');
      setIsProcessing(false);
      setShowCheckoutModal(false);
      setShowSuccessModal(true);
    }, 1000);
  };
  
  const handleReset = () => {
    clearCart();
    setSelectedLocation(null);
    setCustomerName('');
    setCustomerNote('');
    setShowSuccessModal(false);
  };
  
  const handleShare = async () => {
    const shareData = {
      title: 'LastriMart',
      text: 'Coba belanja di LastriMart! Murah dan lengkap.',
      url: window.location.href,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Link disalin!');
    }
  };
  
  const scrollToBanner = (index: number) => {
    if (bannerRef.current) {
      bannerRef.current.scrollTo({ left: index * bannerRef.current.offsetWidth, behavior: 'smooth' });
      setBannerIndex(index);
    }
  };
  
  const loadMore = () => {
    setItemsRendered((prev) => Math.min(prev + ITEMS_PER_LOAD, displayList.length));
  };
  
  const visibleProducts = displayList.slice(0, itemsRendered);
  const hasMore = itemsRendered < displayList.length;
  
  // Banner GIFs based on category
  const getBannerImage = (category: string) => {
    const gifs: Record<string, string> = {
      'Promo': 'https://media.giphy.com/media/qECzaZ9QsmoCsYNwHd/giphy.gif',
      'elektronik': 'https://media.giphy.com/media/3oKIPnmiqNhZXkPv4Q/giphy.gif',
      'fashion': 'https://media.giphy.com/media/26BROrSHlmyzzHf3i/giphy.gif',
      'makanan': 'https://media.giphy.com/media/l0HlTy9x8FZoQvHSQ/giphy.gif',
      'minuman': 'https://media.giphy.com/media/3o7TKoWXm3okO1kgHC/giphy.gif',
      'otomotif': 'https://media.giphy.com/media/3ohc19EK1gypvsYQgg/giphy.gif',
      'rumah tangga': 'https://media.giphy.com/media/l1KVaj5UcbHwrBMqI/giphy.gif',
    };
    return gifs[category.toLowerCase()] || 'https://media.giphy.com/media/3o7TKsQ8MQv99Kq0Ew/giphy.gif';
  };

  const banners = [
    { cat: 'Promo', title: 'PROMO SPESIAL', sub: 'Diskon hingga 50%!', tag: 'SALE', image: getBannerImage('Promo') },
    ...categories.map(cat => ({
      cat,
      title: cat.charAt(0).toUpperCase() + cat.slice(1),
      sub: 'Kategori pilihan terbaik.',
      tag: 'CAT',
      image: getBannerImage(cat),
    })),
  ];

  // Loading screen
  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-[var(--lm-bg-primary)] via-[var(--lm-bg-secondary)] to-[var(--lm-bg-tertiary)] flex flex-col items-center justify-center z-50">
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--lm-accent-primary)] to-[var(--lm-accent-secondary)] blur-xl opacity-50 animate-pulse rounded-full"></div>
          <div className="relative bg-[var(--lm-bg-primary)]/90 p-8 rounded-3xl border-2 border-[var(--lm-accent-primary)]/50 shadow-[var(--lm-shadow-glow)]">
            <div className="flex items-center gap-3 mb-4">
              <Gamepad2 className="w-12 h-12 text-[var(--lm-accent-primary)]" />
              <span className="text-[var(--lm-accent-primary)] text-2xl font-bold tracking-wider" style={{ fontFamily: '"Press Start 2P", cursive', textShadow: '0 0 10px var(--lm-accent-primary)' }}>
                LASTRIMART
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-1">
                <div className="w-3 h-3 bg-[var(--lm-accent-primary)] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-3 h-3 bg-[var(--lm-accent-secondary)] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-3 h-3 bg-[var(--lm-accent-success)] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <span className="text-[var(--lm-accent-success)] text-sm">Loading...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-[var(--lm-bg-primary)] via-[var(--lm-bg-secondary)] to-[var(--lm-bg-tertiary)]">
      {/* Retro Grid Background */}
      <div className="fixed inset-0 opacity-5 pointer-events-none" 
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,107,53,0.3) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,107,53,0.3) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }} 
      />
      
      {/* Store Closed Overlay */}
      {isStoreClosed && (
        <div className="fixed inset-0 bg-[var(--lm-bg-primary)]/95 z-[9999] flex flex-col items-center justify-center text-center p-8">
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] p-8 rounded-3xl border-2 border-[var(--lm-accent-primary)]/50 shadow-[var(--lm-shadow-glow)] max-w-sm animate-pulse">
            <div className="flex items-center gap-3 mb-4 text-[var(--lm-accent-primary)]">
              <Store className="w-10 h-10" />
              <span className="text-2xl font-bold" style={{ fontFamily: '"Press Start 2P", cursive', textShadow: '0 0 10px var(--lm-accent-primary)' }}>TUTUP</span>
            </div>
            <div className="bg-[var(--lm-bg-primary)] border border-[var(--lm-accent-primary)]/30 p-4 rounded-2xl text-[var(--lm-accent-success)]"
              dangerouslySetInnerHTML={{ __html: closedMessages[currentMessageIndex] || 'TUTUP' }}
            />
          </div>
        </div>
      )}
      
      {/* Main Window */}
      <div className="flex-1 flex flex-col m-2 md:m-4">
        {/* Window Frame with Rounded Edges */}
        <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] rounded-3xl shadow-[var(--lm-shadow)] border-2 border-[var(--lm-border)] flex-1 flex flex-col overflow-hidden">
          {/* Title Bar */}
          <div className="bg-gradient-to-r from-[var(--lm-accent-primary)] via-[var(--lm-accent-secondary)] to-[var(--lm-accent-primary)] px-4 py-3 flex items-center justify-between select-none">
            <div className="flex items-center gap-3">
              <Gamepad2 className="w-6 h-6 text-white" />
              <span className="text-white text-lg font-bold tracking-wider" style={{ fontFamily: '"Press Start 2P", cursive', fontSize: '12px', textShadow: '2px 2px 0 #000' }}>
                LASTRIMART
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors border border-white/20">−</button>
              <button className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors border border-white/20">□</button>
              <button className="w-8 h-8 bg-[var(--lm-accent-danger)]/50 rounded-full flex items-center justify-center text-white hover:bg-[var(--lm-accent-danger)] transition-colors border border-white/20">×</button>
            </div>
          </div>
          
          {/* Toolbar */}
          <div className="bg-[var(--lm-bg-primary)]/80 border-b border-[var(--lm-border)] p-2 md:p-3 space-y-2 md:space-y-0">
            {/* Row 1: Search + Header Message */}
            <div className="flex items-center gap-2">
              {/* Search */}
              <div className="flex items-center bg-[var(--lm-bg-card)] border-2 border-[var(--lm-accent-primary)]/30 rounded-full flex-1 overflow-hidden min-w-0">
                <Search className="w-4 h-4 md:w-5 md:h-5 text-[var(--lm-accent-primary)] ml-3 flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Cari produk..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent border-none outline-none px-2 md:px-3 py-2 w-full text-sm md:text-base text-[var(--lm-text-primary)] placeholder-[var(--lm-text-muted)] min-w-0"
                />
              </div>
              
              {/* Header Message - Hidden on mobile */}
              <div className="hidden md:flex items-center gap-2 flex-shrink-0">
                <span className="text-[var(--lm-accent-success)] font-bold text-sm animate-pulse whitespace-nowrap">{headerMessages[headerIndex]}</span>
              </div>
            </div>
            
            {/* Row 2: Filter Buttons */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1 md:pb-0">
              <button
                onClick={() => handleFilterCategory(null)}
                className="flex items-center gap-1.5 bg-[var(--lm-bg-card)] border-2 border-[var(--lm-accent-success)]/30 px-3 py-1.5 rounded-full hover:border-[var(--lm-accent-success)] hover:shadow-[0_0_15px_rgba(0,255,136,0.3)] transition-all text-xs md:text-sm whitespace-nowrap flex-shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 md:w-4 md:h-4 text-[var(--lm-accent-success)]" /> 
                <span className="text-[var(--lm-text-primary)]">Semua</span>
              </button>
              
              <button
                onClick={() => handleFilterCategory('Promo')}
                className="flex items-center gap-1.5 bg-[var(--lm-bg-card)] border-2 border-[var(--lm-accent-secondary)]/30 px-3 py-1.5 rounded-full hover:border-[var(--lm-accent-secondary)] hover:shadow-[0_0_15px_rgba(247,147,30,0.3)] transition-all text-xs md:text-sm whitespace-nowrap flex-shrink-0"
              >
                <Star className="w-3.5 h-3.5 md:w-4 md:h-4 text-[var(--lm-accent-secondary)]" /> 
                <span className="text-[var(--lm-text-primary)]">Promo</span>
              </button>
              
              <button
                onClick={() => setShowSortModal(true)}
                className="flex items-center gap-1.5 bg-[var(--lm-bg-card)] border-2 border-[var(--lm-accent-primary)]/30 px-3 py-1.5 rounded-full hover:border-[var(--lm-accent-primary)] hover:shadow-[0_0_15px_rgba(255,107,53,0.3)] transition-all text-xs md:text-sm whitespace-nowrap flex-shrink-0"
              >
                <span className="text-[var(--lm-text-primary)]">Urutkan</span>
                <span className="text-[var(--lm-accent-primary)]">▼</span>
              </button>
            </div>
          </div>
          
          {/* Address Bar */}
          <div className="bg-[var(--lm-bg-primary)]/50 border-b border-[var(--lm-border)] px-3 md:px-4 py-2 flex items-center gap-2 text-xs md:text-sm">
            <MapPin className="w-3.5 h-3.5 md:w-4 md:h-4 text-[var(--lm-accent-primary)] flex-shrink-0" />
            <div className="bg-[var(--lm-bg-card)] border border-[var(--lm-border)] rounded-full flex-1 px-3 py-1 min-w-0">
              <span className="text-[var(--lm-accent-success)] truncate block">{currentFilter ? `LastriMart > ${currentFilter}` : 'LastriMart > Semua Produk'}</span>
            </div>
            <span className="text-[var(--lm-accent-secondary)] whitespace-nowrap flex-shrink-0">{displayList.length} barang</span>
          </div>
          
          {/* Content Area */}
          <div className="flex-1 overflow-y-auto bg-gradient-to-b from-[var(--lm-bg-primary)]/50 to-[var(--lm-bg-secondary)]/50">
            {/* News Slideshow - Full Image Banner Style */}
            {!newsLoading && newsItems.length > 0 && (
              <div className="relative mx-3 mt-3 rounded-2xl overflow-hidden border-2 border-[var(--lm-accent-primary)]/30 shadow-[var(--lm-shadow-glow)]">
                <div className="relative h-48 sm:h-56 overflow-hidden">
                  {newsItems.map((news, idx) => (
                    <div
                      key={idx}
                      className={`absolute inset-0 transition-all duration-700 ease-in-out ${
                        newsIndex === idx 
                          ? 'opacity-100 scale-100' 
                          : newsIndex > idx 
                            ? 'opacity-0 scale-95 -translate-x-full' 
                            : 'opacity-0 scale-95 translate-x-full'
                      }`}
                    >
                      {/* Full Width Image Background */}
                      <img 
                        src={news.image} 
                        alt={news.title}
                        className="absolute inset-0 w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = `https://picsum.photos/seed/bogor${idx}/800/400`;
                        }}
                      />
                      {/* Gradient Overlay */}
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--lm-bg-primary)] via-[var(--lm-bg-primary)]/70 to-transparent"></div>
                      <div className="absolute inset-0 bg-gradient-to-t from-[var(--lm-bg-primary)] via-transparent to-transparent"></div>
                      
                      {/* Content */}
                      <div className="absolute inset-0 p-4 flex flex-col justify-end">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="bg-gradient-to-r from-[var(--lm-accent-success)] to-[#00cc6a] text-[var(--lm-bg-primary)] text-xs px-3 py-1 rounded-full font-bold shadow-lg">
                            BERITA
                          </span>
                          {news.source && (
                            <span className="bg-[var(--lm-bg-card)]/80 text-[var(--lm-accent-secondary)] text-xs px-2 py-1 rounded-full backdrop-blur-sm">
                              {news.source}
                            </span>
                          )}
                        </div>
                        <h4 className="text-[var(--lm-text-primary)] font-bold text-base sm:text-lg mb-1 line-clamp-2 drop-shadow-lg" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.3)' }}>
                          {news.title}
                        </h4>
                        {news.excerpt && (
                          <p className="text-[var(--lm-text-secondary)] text-xs sm:text-sm line-clamp-2 mb-2">{news.excerpt}</p>
                        )}
                        <div className="flex items-center gap-3">
                          <a 
                            href={news.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 bg-gradient-to-r from-[var(--lm-accent-success)] to-[#00cc6a] text-[var(--lm-bg-primary)] px-4 py-1.5 rounded-full text-sm font-bold hover:shadow-[0_0_20px_rgba(0,255,136,0.5)] transition-all"
                          >
                            Baca selengkapnya →
                          </a>
                          {news.date && (
                            <span className="text-[var(--lm-text-muted)] text-xs">{news.date}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {/* Navigation Arrows */}
                  <button
                    onClick={() => setNewsIndex((prev) => (prev - 1 + newsItems.length) % newsItems.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-[var(--lm-bg-card)]/80 hover:bg-[var(--lm-accent-primary)] text-[var(--lm-text-primary)] rounded-full flex items-center justify-center transition-all backdrop-blur-sm shadow-lg"
                  >
                    ◀
                  </button>
                  <button
                    onClick={() => setNewsIndex((prev) => (prev + 1) % newsItems.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-[var(--lm-bg-card)]/80 hover:bg-[var(--lm-accent-primary)] text-[var(--lm-text-primary)] rounded-full flex items-center justify-center transition-all backdrop-blur-sm shadow-lg"
                  >
                    ▶
                  </button>
                  
                  {/* News Navigation Dots */}
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
                    {newsItems.slice(0, 10).map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setNewsIndex(idx)}
                        className={`h-2 rounded-full transition-all ${
                          newsIndex === idx 
                            ? 'bg-[var(--lm-accent-success)] w-6 shadow-[0_0_10px_rgba(0,255,136,0.5)]' 
                            : 'bg-white/50 hover:bg-white w-2'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
            
            {/* News Loading State */}
            {newsLoading && (
              <div className="relative mx-3 mt-3 rounded-2xl overflow-hidden border border-[var(--lm-border)] bg-[var(--lm-bg-card)] h-48">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-8 h-8 border-3 border-[var(--lm-accent-primary)] border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-[var(--lm-text-muted)] text-sm">Memuat berita...</span>
                  </div>
                </div>
              </div>
            )}
            
            {/* Banner Carousel */}
            <div className="relative p-3">
              <div ref={bannerRef} className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide h-44 rounded-2xl">
                {banners.map((banner, idx) => (
                  <div key={idx} className="flex-none w-full snap-center relative">
                    <div className="h-44 relative overflow-hidden rounded-2xl border-2 border-[var(--lm-accent-primary)]/30">
                      {/* Banner Background GIF */}
                      <img 
                        src={banner.image} 
                        alt={banner.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      {/* Overlay Gradient */}
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--lm-bg-primary)]/95 via-[var(--lm-bg-primary)]/60 to-[var(--lm-bg-primary)]/20" />
                      {/* GIF Badge */}
                      <div className="absolute top-3 right-3 bg-[#ff3366] text-white text-xs px-3 py-1 rounded-full font-bold flex items-center gap-1 animate-pulse">
                        <span className="inline-block w-2 h-2 bg-white rounded-full"></span>
                        GIF
                      </div>
                      {/* Content - Centered */}
                      <div className="absolute inset-0 flex items-center justify-center p-6">
                        <div className="text-[var(--lm-text-primary)] text-center max-w-[80%]">
                          <div className="bg-gradient-to-r from-[#ff6b35] to-[#f7931e] text-white text-xs px-4 py-1 inline-block mb-2 font-bold rounded-full shadow-[0_0_15px_rgba(255,107,53,0.5)]">{banner.tag}</div>
                          <h3 className="text-xl font-bold mb-1 text-white" style={{ fontFamily: '"Press Start 2P", cursive', fontSize: '12px', textShadow: '0 0 20px #ff6b35' }}>{banner.title}</h3>
                          <p className="text-sm opacity-90 mb-3 text-[var(--lm-accent-success)]">{banner.sub}</p>
                          <button
                            onClick={() => handleFilterCategory(banner.cat)}
                            className="bg-gradient-to-r from-[var(--lm-accent-success)] to-[#00cc6a] text-[var(--lm-bg-primary)] px-5 py-2 text-sm font-bold rounded-full hover:shadow-[0_0_25px_rgba(0,255,136,0.5)] transition-all"
                          >
                            Lihat Koleksi →
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {/* Navigation Buttons */}
              <button
                onClick={() => scrollToBanner((bannerIndex - 1 + banners.length) % banners.length)}
                className="absolute left-6 top-1/2 -translate-y-1/2 bg-[var(--lm-bg-card)]/90 hover:bg-[var(--lm-accent-primary)] w-10 h-10 flex items-center justify-center rounded-full border-2 border-[var(--lm-accent-primary)]/30 shadow-[0_0_15px_rgba(255,107,53,0.3)] text-sm font-bold transition-all"
              >
                <span className="text-[var(--lm-text-primary)]">◀</span>
              </button>
              <button
                onClick={() => scrollToBanner((bannerIndex + 1) % banners.length)}
                className="absolute right-6 top-1/2 -translate-y-1/2 bg-[var(--lm-bg-card)]/90 hover:bg-[var(--lm-accent-primary)] w-10 h-10 flex items-center justify-center rounded-full border-2 border-[var(--lm-accent-primary)]/30 shadow-[0_0_15px_rgba(255,107,53,0.3)] text-sm font-bold transition-all"
              >
                <span className="text-[var(--lm-text-primary)]">▶</span>
              </button>
              {/* Dots */}
              <div className="absolute bottom-5 left-0 right-0 flex justify-center gap-2">
                {banners.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => scrollToBanner(idx)}
                    className={`w-3 h-3 rounded-full transition-all ${
                      bannerIndex === idx ? 'bg-[var(--lm-accent-primary)] scale-125 shadow-[0_0_10px_var(--lm-accent-primary)]' : 'bg-[var(--lm-text-muted)] hover:bg-[var(--lm-text-secondary)]'
                    }`}
                  />
                ))}
              </div>
            </div>
            
            {/* Categories Quick Access */}
            <div className="bg-[var(--lm-bg-primary)]/30 p-3 flex overflow-x-auto gap-2 scrollbar-hide">
              <button
                onClick={() => handleFilterCategory('Promo')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 text-sm whitespace-nowrap transition-all ${
                  currentFilter === 'Promo' 
                    ? 'bg-[var(--lm-accent-secondary)] text-[var(--lm-bg-primary)] border-[var(--lm-accent-secondary)] shadow-[0_0_15px_rgba(247,147,30,0.5)]' 
                    : 'bg-[var(--lm-bg-card)] border-[var(--lm-accent-secondary)]/30 text-[var(--lm-text-primary)] hover:border-[var(--lm-accent-secondary)]'
                }`}
              >
                <Star className="w-4 h-4" /> Promo
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => handleFilterCategory(cat)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 text-sm whitespace-nowrap transition-all ${
                    currentFilter === cat 
                      ? 'bg-[var(--lm-accent-primary)] text-white border-[var(--lm-accent-primary)] shadow-[0_0_15px_rgba(255,107,53,0.5)]' 
                      : 'bg-[var(--lm-bg-card)] border-[var(--lm-accent-primary)]/30 text-[var(--lm-text-primary)] hover:border-[var(--lm-accent-primary)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            
            {/* Product Grid */}
            <div className="p-3">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {visibleProducts.length === 0 ? (
                  <div className="col-span-full text-center py-12 bg-[var(--lm-bg-card)] rounded-2xl border border-[var(--lm-accent-primary)]/20">
                    <Search className="w-12 h-12 text-[var(--lm-accent-primary)]/50 mx-auto mb-2" />
                    <p className="text-[var(--lm-accent-primary)]/70">Tidak ada produk ditemukan</p>
                  </div>
                ) : (
                  visibleProducts.map((product) => (
                    <div
                      key={product.id}
                      onClick={() => handleOpenProduct(product)}
                      className={`bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] rounded-2xl border-2 border-[var(--lm-accent-primary)]/20 cursor-pointer hover:border-[var(--lm-accent-primary)] hover:shadow-[0_0_20px_rgba(255,107,53,0.3)] transition-all overflow-hidden relative ${product.stock === 0 ? 'opacity-90' : ''}`}
                    >
                      {/* Product Image */}
                      <div className="h-28 bg-[var(--lm-bg-primary)] relative overflow-hidden">
                        <img
                          src={getImageUrl(product.imageUrl1, `https://picsum.photos/seed/${product.id}/200/200`)}
                          alt={product.name}
                          className={`w-full h-full object-cover ${product.stock === 0 ? 'grayscale' : ''}`}
                        />
                        {/* Stock indicator */}
                        {product.stock !== undefined && product.stock > 0 && product.stock <= 5 && (
                          <div className="absolute top-2 left-2 bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                            Sisa {product.stock}
                          </div>
                        )}
                        {/* HABIS overlay */}
                        {product.stock === 0 && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-[2px]">
                            <span className="text-white font-bold text-2xl tracking-widest bg-red-600/80 px-4 py-2 rounded-lg transform -rotate-12" style={{ fontFamily: '"Press Start 2P", cursive', fontSize: '14px', textShadow: '2px 2px 0 #000' }}>
                              HABIS
                            </span>
                          </div>
                        )}
                        {[product.imageUrl1, product.imageUrl2, product.imageUrl3].filter(Boolean).length > 1 && (
                          <div className="absolute bottom-2 right-2 bg-[var(--lm-accent-primary)] text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                            {[product.imageUrl1, product.imageUrl2, product.imageUrl3].filter(Boolean).length} 📷
                          </div>
                        )}
                      </div>
                      {/* Product Info */}
                      <div className="p-3">
                        <h3 className={`text-sm font-bold truncate ${product.stock === 0 ? 'text-gray-400' : 'text-[var(--lm-text-primary)]'}`}>{product.name}</h3>
                        <p className={`font-bold ${product.stock === 0 ? 'text-gray-400' : 'text-[var(--lm-accent-success)]'}`}>{formatIDR(product.price)}</p>
                        {product.originalPrice && product.originalPrice > product.price && (
                          <p className="text-[var(--lm-accent-primary)]/60 text-xs line-through">{formatIDR(product.originalPrice)}</p>
                        )}
                        <p className="text-xs text-[var(--lm-accent-secondary)]/70 truncate">{product.category}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            
            {/* Load More */}
            <div className="text-center p-4">
              {hasMore ? (
                <button
                  onClick={loadMore}
                  className="bg-gradient-to-r from-[var(--lm-accent-primary)] to-[var(--lm-accent-secondary)] text-white px-8 py-3 rounded-full font-bold hover:shadow-[0_0_25px_rgba(255,107,53,0.5)] transition-all"
                >
                  Muat Lagi
                </button>
              ) : displayList.length > 0 ? (
                <span className="text-[var(--lm-accent-primary)]/50 text-sm">Tidak ada lagi produk</span>
              ) : null}
            </div>
            
            {/* Footer Info */}
            <div className="bg-[var(--lm-bg-primary)]/80 border-t border-[var(--lm-accent-primary)]/20 p-6 m-3 rounded-2xl">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="flex items-start gap-3">
                  <Store className="w-6 h-6 text-[var(--lm-accent-primary)]" />
                  <div>
                    <h4 className="font-bold text-[var(--lm-accent-primary)] mb-1">Tentang Kami</h4>
                    <p className="text-[var(--lm-text-secondary)]">Belanja kebutuhan sehari-hari mudah, murah, dan terpercaya.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-6 h-6 text-[var(--lm-accent-primary)]" />
                  <div>
                    <h4 className="font-bold text-[var(--lm-accent-primary)] mb-1">Kontak</h4>
                    <p className="text-[var(--lm-text-secondary)]">Karangggen, Depok</p>
                    <p className="text-[var(--lm-text-secondary)]">+62 851-5714-2202</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MessageCircle className="w-6 h-6 text-[var(--lm-accent-primary)]" />
                  <div>
                    <h4 className="font-bold text-[var(--lm-accent-primary)] mb-1">Jam Buka</h4>
                    <p className="text-[var(--lm-text-secondary)]">Senin - Minggu</p>
                    <p className="text-[var(--lm-accent-success)]">08:00 - 00:00 WIB</p>
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-[var(--lm-accent-primary)]/20 text-center">
                <button
                  onClick={handleShare}
                  className="text-[var(--lm-accent-success)] hover:text-[var(--lm-text-primary)] transition-colors text-sm"
                >
                  📤 Bagikan Aplikasi
                </button>
              </div>
            </div>
          </div>
          
          {/* Status Bar */}
          <div className="bg-[var(--lm-bg-primary)] border-t border-[var(--lm-accent-primary)]/20 px-4 py-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-4">
              <span className="text-[var(--lm-accent-success)]">● Online</span>
              <span className="text-[var(--lm-text-secondary)]">{cartItems.length} item di keranjang</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[var(--lm-accent-secondary)]">© 2024 LastriMart</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Bottom Navigation Bar */}
      <div className="bg-gradient-to-r from-[var(--lm-bg-card)] via-[var(--lm-bg-primary)] to-[var(--lm-bg-card)] border-t-2 border-[var(--lm-accent-primary)]/30 h-14 flex items-center justify-around px-4 shadow-[0_-5px_30px_rgba(255,107,53,0.2)]">
        <button
          onClick={() => handleFilterCategory(null)}
          className="flex flex-col items-center gap-1 text-[var(--lm-accent-primary)] hover:text-[var(--lm-accent-success)] transition-colors"
        >
          <Gamepad2 className="w-5 h-5" />
          <span className="text-xs">Beranda</span>
        </button>
        <button
          onClick={() => handleFilterCategory('Promo')}
          className="flex flex-col items-center gap-1 text-[var(--lm-text-secondary)] hover:text-[var(--lm-accent-secondary)] transition-colors"
        >
          <Star className="w-5 h-5" />
          <span className="text-xs">Promo</span>
        </button>
        <button
          onClick={() => setShowCartModal(true)}
          className="relative flex flex-col items-center gap-1 text-[var(--lm-text-secondary)] hover:text-[var(--lm-accent-success)] transition-colors"
        >
          <div className="relative">
            <ShoppingBasket className="w-5 h-5" />
            {cartItems.length > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-[var(--lm-accent-primary)] text-white text-xs rounded-full flex items-center justify-center font-bold animate-pulse">
                {cartItems.length}
              </span>
            )}
          </div>
          <span className="text-xs">Keranjang</span>
        </button>
        <button
          onClick={handleShare}
          className="flex flex-col items-center gap-1 text-[var(--lm-text-secondary)] hover:text-[var(--lm-accent-success)] transition-colors"
        >
          <Share2 className="w-5 h-5" />
          <span className="text-xs">Bagikan</span>
        </button>
      </div>
      
      {/* Floating Cart Button (Mobile) */}
      <button
        onClick={() => setShowCartModal(true)}
        className="fixed bottom-20 right-4 w-16 h-16 bg-gradient-to-r from-[var(--lm-accent-primary)] to-[var(--lm-accent-secondary)] rounded-full shadow-[0_0_30px_rgba(255,107,53,0.5)] flex items-center justify-center z-50 md:hidden border-2 border-white/30"
      >
        <div className="relative">
          <ShoppingBasket className="w-7 h-7 text-white" />
          {cartItems.length > 0 && (
            <span className="absolute -top-3 -right-3 w-6 h-6 bg-[var(--lm-accent-success)] text-[var(--lm-bg-primary)] text-sm rounded-full flex items-center justify-center font-bold">
              {cartItems.length}
            </span>
          )}
        </div>
      </button>
      
      {/* Sort Modal */}
      {showSortModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={() => setShowSortModal(false)}>
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] rounded-3xl border-2 border-[var(--lm-accent-primary)]/30 w-full max-w-xs overflow-hidden shadow-[0_0_40px_rgba(255,107,53,0.3)]" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#ff6b35] to-[#f7931e] p-4">
              <h3 className="text-white font-bold text-lg flex items-center gap-2">
                <span>🎮</span> Urutkan Produk
              </h3>
            </div>
            <div className="p-3">
              {[
                { type: 'random' as const, label: 'Acak', icon: '🎲' },
                { type: 'name_asc' as const, label: 'Nama A-Z', icon: '🔤' },
                { type: 'name_desc' as const, label: 'Nama Z-A', icon: '🔠' },
                { type: 'price_asc' as const, label: 'Harga Terendah', icon: '📈' },
                { type: 'price_desc' as const, label: 'Harga Tertinggi', icon: '📉' },
              ].map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => handleSort(opt.type)}
                  className={`w-full text-left px-4 py-3 rounded-xl mb-2 transition-all ${
                    sortType === opt.type 
                      ? 'bg-[var(--lm-accent-primary)] text-white shadow-[0_0_15px_rgba(255,107,53,0.4)]' 
                      : 'bg-[var(--lm-bg-primary)] text-[var(--lm-text-primary)] hover:bg-[var(--lm-bg-card)]'
                  }`}
                >
                  <span className="mr-2">{opt.icon}</span> {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      
      {/* Product Modal */}
      {showProductModal && selectedProduct && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center" onClick={handleCloseProductModal}>
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] w-full h-full sm:max-w-md sm:h-auto sm:max-h-[90vh] sm:rounded-3xl border-2 border-[var(--lm-accent-primary)]/30 overflow-hidden shadow-[0_0_40px_rgba(255,107,53,0.3)] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {/* Image Gallery with Swipe */}
            <div 
              className="h-72 sm:h-64 bg-[var(--lm-bg-primary)] relative overflow-hidden flex-shrink-0"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {getProductImages().length > 0 ? (
                <>
                  <img
                    src={getProductImages()[currentImageIndex]}
                    alt={selectedProduct.name}
                    className={`w-full h-full object-cover ${selectedProduct.stock === 0 ? 'grayscale' : ''}`}
                  />
                  {/* HABIS overlay on modal image */}
                  {selectedProduct.stock === 0 && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center backdrop-blur-[2px]">
                      <span className="text-white font-bold text-3xl tracking-widest bg-red-600/80 px-6 py-3 rounded-lg transform -rotate-12" style={{ fontFamily: '"Press Start 2P", cursive', fontSize: '18px', textShadow: '2px 2px 0 #000' }}>
                        HABIS
                      </span>
                    </div>
                  )}
                  {getProductImages().length > 1 && (
                    <>
                      <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
                        {getProductImages().map((_, idx) => (
                          <div
                            key={idx}
                            className={`w-2 h-2 rounded-full transition-all ${
                              currentImageIndex === idx ? 'bg-[var(--lm-accent-primary)] w-4' : 'bg-white/50'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="absolute bottom-3 right-3 bg-[var(--lm-bg-primary)]/80 px-2 py-1 rounded-full text-xs text-white">
                        Geser untuk lihat gambar lain
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--lm-accent-primary)]/50">
                  Tidak ada gambar
                </div>
              )}
              <button
                onClick={handleCloseProductModal}
                className="absolute top-3 right-3 w-10 h-10 bg-[var(--lm-bg-primary)]/80 rounded-full flex items-center justify-center text-white border border-[var(--lm-accent-primary)]/30"
              >
                <X className="w-5 h-5" />
              </button>
              {/* Share Button */}
              <button
                onClick={handleProductShare}
                className="absolute top-3 left-3 w-10 h-10 bg-[var(--lm-bg-primary)]/80 rounded-full flex items-center justify-center text-[var(--lm-accent-success)] border border-[var(--lm-accent-success)]/30 hover:border-[var(--lm-accent-success)] hover:shadow-[0_0_15px_rgba(0,255,136,0.3)] transition-all"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </div>
            
            {/* Product Details - Scrollable */}
            <div className="p-4 overflow-y-auto flex-1 min-h-0">
              <div className="flex items-start justify-between mb-2">
                <h2 className="text-lg sm:text-xl font-bold text-[var(--lm-text-primary)]">{selectedProduct.name}</h2>
                <span className="bg-[var(--lm-accent-primary)]/20 text-[var(--lm-accent-primary)] px-3 py-1 rounded-full text-xs flex-shrink-0 ml-2">
                  {selectedProduct.category}
                </span>
              </div>
              
              <div className="flex items-center gap-3 mb-3">
                <span className={`text-xl sm:text-2xl font-bold ${selectedProduct.stock === 0 ? 'text-gray-400' : 'text-[var(--lm-accent-success)]'}`}>{formatIDR(selectedProduct.price)}</span>
                {selectedProduct.originalPrice && selectedProduct.originalPrice > selectedProduct.price && (
                  <span className="text-[var(--lm-accent-primary)]/60 line-through">{formatIDR(selectedProduct.originalPrice)}</span>
                )}
              </div>
              
              {/* Stock Info */}
              {selectedProduct.stock !== undefined && (
                <div className={`mb-3 px-3 py-2 rounded-xl text-sm font-medium ${
                  selectedProduct.stock === 0 
                    ? 'bg-red-500/20 text-red-500' 
                    : selectedProduct.stock <= 5 
                      ? 'bg-yellow-500/20 text-yellow-600' 
                      : 'bg-[var(--lm-accent-success)]/20 text-[var(--lm-accent-success)]'
                }`}>
                  {selectedProduct.stock === 0 
                    ? '⚠️ Stok Habis' 
                    : selectedProduct.stock <= 5 
                      ? `⚠️ Sisa ${selectedProduct.stock} item` 
                      : `✓ Stok: ${selectedProduct.stock}`}
                </div>
              )}
              
              {selectedProduct.description && (
                <p className="text-[var(--lm-text-secondary)] text-sm mb-4">{selectedProduct.description}</p>
              )}
              
              {/* Quantity Selector */}
              <div className="flex items-center justify-between bg-[var(--lm-bg-primary)] rounded-2xl p-3 mb-4">
                <span className="text-[var(--lm-text-primary)]">Jumlah:</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedQty(Math.max(1, selectedQty - 1))}
                    disabled={selectedProduct.stock === 0}
                    className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
                      selectedProduct.stock === 0 
                        ? 'bg-gray-200 text-gray-400 border-gray-300 cursor-not-allowed' 
                        : 'bg-[var(--lm-bg-card)] text-[var(--lm-text-primary)] border-[var(--lm-accent-primary)]/30 hover:border-[var(--lm-accent-primary)]'
                    }`}
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className={`text-xl font-bold w-10 text-center ${selectedProduct.stock === 0 ? 'text-gray-400' : 'text-[var(--lm-text-primary)]'}`}>{selectedQty}</span>
                  <button
                    onClick={() => setSelectedQty(Math.min(selectedProduct.stock || 999, selectedQty + 1))}
                    disabled={selectedProduct.stock === 0 || (selectedProduct.stock !== undefined && selectedQty >= selectedProduct.stock)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
                      selectedProduct.stock === 0 || (selectedProduct.stock !== undefined && selectedQty >= selectedProduct.stock)
                        ? 'bg-gray-200 text-gray-400 border-gray-300 cursor-not-allowed' 
                        : 'bg-[var(--lm-bg-card)] text-[var(--lm-text-primary)] border-[var(--lm-accent-primary)]/30 hover:border-[var(--lm-accent-primary)]'
                    }`}
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
              
              {/* Total */}
              <div className="flex items-center justify-between mb-4">
                <span className="text-[var(--lm-text-secondary)]">Total:</span>
                <span className={`text-xl font-bold ${selectedProduct.stock === 0 ? 'text-gray-400' : 'text-[var(--lm-accent-success)]'}`}>{formatIDR(selectedProduct.price * selectedQty)}</span>
              </div>
              
              {/* Share Link Section */}
              <div className="p-3 bg-[var(--lm-bg-primary)] rounded-2xl border border-[var(--lm-accent-primary)]/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[var(--lm-text-secondary)] text-sm">Bagikan produk ini:</span>
                  <button
                    onClick={handleProductShare}
                    className="flex items-center gap-1 text-[var(--lm-accent-success)] text-sm hover:text-[var(--lm-text-primary)] transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    Salin Link
                  </button>
                </div>
                <div className="bg-[var(--lm-bg-card)] rounded-xl p-2 text-xs text-[var(--lm-text-muted)] truncate">
                  {typeof window !== 'undefined' && `${window.location.origin}?product=${selectedProduct.id}`}
                </div>
              </div>
            </div>
            
            {/* Fixed Add to Cart Button - Always Visible */}
            <div className="p-4 border-t border-[var(--lm-border)] bg-[var(--lm-bg-card)] flex-shrink-0">
              <button
                onClick={handleAddToCart}
                disabled={selectedProduct.stock === 0}
                className={`w-full py-4 rounded-2xl font-bold text-lg transition-all flex items-center justify-center gap-2 ${
                  selectedProduct.stock === 0
                    ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                    : 'bg-gradient-to-r from-[var(--lm-accent-primary)] to-[var(--lm-accent-secondary)] text-white hover:shadow-[0_0_30px_rgba(255,107,53,0.5)]'
                }`}
              >
                <ShoppingBasket className="w-5 h-5" />
                {selectedProduct.stock === 0 ? 'Stok Habis' : 'Tambah ke Keranjang'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Cart Modal */}
      {showCartModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-end md:items-center justify-center" onClick={() => setShowCartModal(false)}>
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] w-full md:max-w-md md:rounded-3xl rounded-t-3xl border-2 border-[var(--lm-accent-primary)]/30 overflow-hidden shadow-[0_0_40px_rgba(255,107,53,0.3)] max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#ff6b35] to-[#f7931e] p-4 flex items-center justify-between">
              <h3 className="text-white font-bold text-lg flex items-center gap-2">
                <ShoppingBasket className="w-5 h-5" />
                Keranjang Belanja
              </h3>
              <button
                onClick={() => setShowCartModal(false)}
                className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-96">
              {cartItems.length === 0 ? (
                <div className="text-center py-12">
                  <ShoppingBasket className="w-16 h-16 text-[var(--lm-accent-primary)]/30 mx-auto mb-3" />
                  <p className="text-[var(--lm-text-secondary)]">Keranjang kosong</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 bg-[var(--lm-bg-primary)] p-3 rounded-2xl">
                      <img
                        src={getImageUrl(item.imageUrl1, `https://picsum.photos/seed/${item.id}/100/100`)}
                        alt={item.name}
                        className="w-16 h-16 object-cover rounded-xl"
                      />
                      <div className="flex-1">
                        <h4 className="text-[var(--lm-text-primary)] font-bold text-sm truncate">{item.name}</h4>
                        <p className="text-[var(--lm-accent-success)] text-sm">{formatIDR(item.price)}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <button
                            onClick={() => updateQty(item.id, item.qty - 1)}
                            className="w-6 h-6 bg-[var(--lm-bg-card)] rounded-full flex items-center justify-center text-[var(--lm-text-primary)] text-xs border border-[var(--lm-accent-primary)]/30"
                          >
                            -
                          </button>
                          <span className="text-[var(--lm-text-primary)] text-sm">{item.qty}</span>
                          <button
                            onClick={() => updateQty(item.id, item.qty + 1)}
                            className="w-6 h-6 bg-[var(--lm-bg-card)] rounded-full flex items-center justify-center text-[var(--lm-text-primary)] text-xs border border-[var(--lm-accent-primary)]/30"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[var(--lm-accent-secondary)] font-bold">{formatIDR(item.price * item.qty)}</p>
                        <button
                          onClick={() => removeItem(item.id)}
                          className="text-[var(--lm-accent-danger)] text-xs mt-1 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            {cartItems.length > 0 && (
              <div className="p-4 border-t border-[var(--lm-accent-primary)]/20">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[var(--lm-text-secondary)]">Total:</span>
                  <span className="text-2xl font-bold text-[var(--lm-accent-success)]">{formatIDR(getTotal())}</span>
                </div>
                <button
                  onClick={handleCheckout}
                  className="w-full bg-gradient-to-r from-[var(--lm-accent-success)] to-[#00cc6a] text-[var(--lm-bg-primary)] py-4 rounded-2xl font-bold text-lg hover:shadow-[0_0_30px_rgba(0,255,136,0.5)] transition-all"
                >
                  Checkout Sekarang
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Location Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-end md:items-center justify-center" onClick={() => setShowLocationModal(false)}>
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] w-full md:max-w-lg md:rounded-3xl rounded-t-3xl border-2 border-[var(--lm-accent-primary)]/30 overflow-hidden shadow-[0_0_40px_rgba(255,107,53,0.3)] max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#ff6b35] to-[#f7931e] p-4 flex items-center justify-between">
              <h3 className="text-white font-bold text-lg flex items-center gap-2">
                <MapPin className="w-5 h-5" />
                Pilih Lokasi Pengiriman
              </h3>
              <button
                onClick={() => setShowLocationModal(false)}
                className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4">
              {/* Map Container */}
              <div className="h-64 bg-[var(--lm-bg-primary)] rounded-2xl overflow-hidden mb-4 border border-[var(--lm-accent-primary)]/20">
                <div ref={mapRef} className="w-full h-full" />
              </div>
              
              {/* Location Status */}
              <div className={`p-3 rounded-2xl mb-4 flex items-center gap-2 ${
                locationStatus === 'valid' ? 'bg-[var(--lm-accent-success)]/20 text-[var(--lm-accent-success)]' :
                locationStatus === 'invalid' ? 'bg-[var(--lm-accent-danger)]/20 text-[var(--lm-accent-danger)]' :
                locationStatus === 'error' ? 'bg-[var(--lm-accent-danger)]/20 text-[var(--lm-accent-danger)]' :
                'bg-[var(--lm-accent-secondary)]/20 text-[var(--lm-accent-secondary)]'
              }`}>
                {locationStatus === 'searching' && <Loader2 className="w-5 h-5 animate-spin" />}
                {locationStatus === 'valid' && <CheckCircle className="w-5 h-5" />}
                {locationStatus === 'invalid' && <X className="w-5 h-5" />}
                {locationStatus === 'error' && <X className="w-5 h-5" />}
                <span className="text-sm">
                  {locationStatus === 'searching' && 'Mencari lokasi...'}
                  {locationStatus === 'valid' && 'Lokasi dalam area pengiriman!'}
                  {locationStatus === 'invalid' && 'Lokasi di luar area pengiriman'}
                  {locationStatus === 'error' && 'Gagal mendapatkan lokasi'}
                </span>
              </div>
              
              {/* Auto Detect Button */}
              <button
                onClick={handleAutoDetectLocation}
                className="w-full bg-[var(--lm-bg-card)] border-2 border-[var(--lm-accent-primary)]/30 text-[var(--lm-text-primary)] py-3 rounded-2xl flex items-center justify-center gap-2 hover:border-[var(--lm-accent-primary)] hover:bg-[var(--lm-accent-primary)]/10 transition-colors mb-4"
              >
                <Crosshair className="w-5 h-5 text-[var(--lm-accent-primary)]" />
                <span className="font-medium">Deteksi Lokasi Otomatis</span>
              </button>
              
              {/* Confirm Button */}
              <button
                onClick={handleConfirmLocation}
                disabled={locationStatus !== 'valid'}
                className={`w-full py-4 rounded-2xl font-bold text-lg transition-all ${
                  locationStatus === 'valid'
                    ? 'bg-gradient-to-r from-[var(--lm-accent-success)] to-[#00cc6a] text-[var(--lm-bg-primary)] hover:shadow-[0_0_30px_rgba(0,255,136,0.5)]'
                    : 'bg-[var(--lm-bg-card)] text-[var(--lm-text-muted)] cursor-not-allowed'
                }`}
              >
                Konfirmasi Lokasi
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Checkout Modal */}
      {showCheckoutModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-end md:items-center justify-center" onClick={() => setShowCheckoutModal(false)}>
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] w-full md:max-w-md md:rounded-3xl rounded-t-3xl border-2 border-[var(--lm-accent-primary)]/30 overflow-hidden shadow-[0_0_40px_rgba(255,107,53,0.3)] max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-[#ff6b35] to-[#f7931e] p-4 flex items-center justify-between">
              <h3 className="text-white font-bold text-lg flex items-center gap-2">
                <Coins className="w-5 h-5" />
                Konfirmasi Pesanan
              </h3>
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-96">
              {/* Order Summary */}
              <div className="bg-[var(--lm-bg-primary)] p-4 rounded-2xl mb-4">
                <h4 className="text-[var(--lm-accent-primary)] font-bold mb-2">Ringkasan Pesanan</h4>
                <div className="space-y-2 text-sm">
                  {cartItems.map((item) => (
                    <div key={item.id} className="flex justify-between text-[var(--lm-text-secondary)]">
                      <span>{item.name} x{item.qty}</span>
                      <span>{formatIDR(item.price * item.qty)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[var(--lm-accent-primary)]/20 mt-3 pt-3 flex justify-between">
                  <span className="text-[var(--lm-text-primary)] font-bold">Total</span>
                  <span className="text-[var(--lm-accent-success)] font-bold text-lg">{formatIDR(getTotal())}</span>
                </div>
              </div>
              
              {/* Customer Info */}
              <div className="space-y-3">
                <div>
                  <label className="text-[var(--lm-text-secondary)] text-sm mb-1 block">Nama Lengkap *</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masukkan nama Anda"
                    className="w-full bg-[var(--lm-bg-primary)] border-2 border-[var(--lm-accent-primary)]/30 rounded-2xl px-4 py-3 text-[var(--lm-text-primary)] placeholder-[var(--lm-text-muted)] focus:border-[var(--lm-accent-primary)] outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[var(--lm-text-secondary)] text-sm mb-1 block">Catatan (opsional)</label>
                  <textarea
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Tambahkan catatan pesanan..."
                    rows={3}
                    className="w-full bg-[var(--lm-bg-primary)] border-2 border-[var(--lm-accent-primary)]/30 rounded-2xl px-4 py-3 text-[var(--lm-text-primary)] placeholder-[var(--lm-text-muted)] focus:border-[var(--lm-accent-primary)] outline-none transition-colors resize-none"
                  />
                </div>
              </div>
            </div>
            
            <div className="p-4 border-t border-[var(--lm-accent-primary)]/20">
              <button
                onClick={handleProcessCheckout}
                disabled={!customerName.trim() || isProcessing}
                className={`w-full py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
                  customerName.trim() && !isProcessing
                    ? 'bg-gradient-to-r from-[var(--lm-accent-success)] to-[#00cc6a] text-[var(--lm-bg-primary)] hover:shadow-[0_0_30px_rgba(0,255,136,0.5)]'
                    : 'bg-[var(--lm-bg-card)] text-[var(--lm-text-muted)] cursor-not-allowed'
                }`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-5 h-5" />
                    Pesan via WhatsApp
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-gradient-to-br from-[var(--lm-bg-card)] to-[var(--lm-bg-primary)] rounded-3xl border-2 border-[var(--lm-accent-success)]/30 w-full max-w-sm overflow-hidden shadow-[0_0_40px_rgba(0,255,136,0.3)] text-center">
            <div className="p-8">
              <div className="w-20 h-20 bg-[var(--lm-accent-success)]/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10 text-[var(--lm-accent-success)]" />
              </div>
              <h3 className="text-[var(--lm-text-primary)] font-bold text-xl mb-2">Pesanan Terkirim!</h3>
              <p className="text-[var(--lm-text-secondary)] mb-6">Pesanan Anda telah dikirim ke WhatsApp. Silakan tunggu konfirmasi dari kami.</p>
              <button
                onClick={handleReset}
                className="w-full bg-gradient-to-r from-[var(--lm-accent-primary)] to-[var(--lm-accent-secondary)] text-white py-4 rounded-2xl font-bold hover:shadow-[0_0_30px_rgba(255,107,53,0.5)] transition-all"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-[var(--lm-accent-success)] text-[var(--lm-bg-primary)] px-6 py-3 rounded-full font-bold shadow-[0_0_20px_rgba(0,255,136,0.5)] z-50 animate-bounce">
          {toast}
        </div>
      )}
      
      {/* Custom Styles */}
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap');
        
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}

// Loading fallback component
function LastriMartLoading() {
  return (
    <div className="fixed inset-0 bg-gradient-to-br from-[var(--lm-bg-primary)] via-[var(--lm-bg-secondary)] to-[var(--lm-bg-tertiary)] flex flex-col items-center justify-center z-50">
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--lm-accent-primary)] to-[var(--lm-accent-secondary)] blur-xl opacity-50 animate-pulse rounded-full"></div>
        <div className="relative bg-[var(--lm-bg-primary)]/90 p-8 rounded-3xl border-2 border-[var(--lm-accent-primary)]/50 shadow-[var(--lm-shadow-glow)]">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 border-3 border-[var(--lm-accent-primary)] border-t-transparent rounded-full animate-spin"></div>
            <span className="text-[var(--lm-accent-success)] text-sm">Loading...</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Main export with Suspense wrapper
export default function Page() {
  return (
    <Suspense fallback={<LastriMartLoading />}>
      <LastriMart />
    </Suspense>
  );
}

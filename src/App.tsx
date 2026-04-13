import { useState, useEffect } from "react";
import { 
  Monitor, 
  Smartphone, 
  Usb, 
  Search, 
  Play, 
  Info, 
  Download, 
  CheckCircle2, 
  AlertCircle,
  ChevronRight,
  Filter,
  ArrowRight,
  Cable,
  X,
  ArrowUpDown,
  SortAsc,
  SortDesc,
  Calendar,
  Clock,
  Star,
  Plus,
  ThumbsUp,
  ChevronDown,
  Bell,
  Menu,
  CheckSquare,
  Check,
  Settings,
  Subtitles,
  Maximize,
  Volume2,
  Square,
  SkipBack,
  SkipForward,
  ListVideo,
  MonitorSmartphone
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { QRCodeSVG } from 'qrcode.react';
import { QRScanner } from './components/QRScanner';
import { VideoPlayer } from './components/VideoPlayer';
import { auth, db, signIn } from "./firebase";
import { collection, doc, setDoc, onSnapshot, query, where, getDocs, addDoc, updateDoc } from "firebase/firestore";

// --- Types ---

export interface Movie {
  id: string;
  title: string;
  description: string;
  year: number;
  genre: string[];
  rating: number;
  duration: string;
  posterUrl: string;
  backdropUrl: string;
  fileSize: string;
  quality: "4K" | "1080p" | "720p";
  cast: string[];
  trailerUrl: string;
  videoUrl: string;
  type: "movie" | "series" | "music video";
  seasons?: {
    number: number;
    episodes: {
      title: string;
      duration: string;
      videoUrl: string;
      thumbnail?: string;
    }[];
  }[];
}

export interface Device {
  id: string;
  name: string;
  type: "desktop" | "mobile" | "USB Drive";
  lastActive?: number;
  sessionId?: string;
  isConnected?: boolean;
}

export interface TransferRequest {
  id: string;
  sessionId: string;
  movieIds: string[];
  destinationDeviceId: string;
  status: "pending" | "transferring" | "completed" | "failed";
  createdAt: number;
}

// --- Utils ---

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const extractVideoMetadata = (file: File): Promise<{ duration: number, thumbnail: string }> => {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.src = URL.createObjectURL(file);
    
    video.onloadedmetadata = () => {
      // Seek to 10% of the video or 5 seconds, whichever is smaller, to get a good thumbnail
      video.currentTime = Math.min(video.duration * 0.1, 5);
    };
    
    video.onseeked = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 400;
      canvas.height = video.videoHeight || 600;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const thumbnail = canvas.toDataURL('image/jpeg');
      
      resolve({ duration: video.duration, thumbnail });
      URL.revokeObjectURL(video.src);
    };
    
    video.onerror = () => {
      resolve({ duration: 0, thumbnail: `https://picsum.photos/seed/${file.name}/400/600` });
      URL.revokeObjectURL(video.src);
    };
  });
};

const getBaseTitle = (filename: string) => {
  let name = filename.replace(/\.[^/.]+$/, "");
  name = name.replace(/s\d+e\d+/i, "")
             .replace(/ep(isode)?\s*\d+/i, "")
             .replace(/-\s*\d+$/, "")
             .replace(/\[.*?\]/g, "")
             .replace(/\(.*?\)/g, "")
             .trim();
  return name || filename.replace(/\.[^/.]+$/, "");
};

// --- Constants ---

export const MOCK_MOVIES: Movie[] = [
  {
    id: "1",
    title: "Interstellar",
    description: "A team of explorers travel through a wormhole in space in an attempt to ensure humanity's survival.",
    year: 2014,
    genre: ["Sci-Fi", "Drama", "Adventure"],
    rating: 8.7,
    duration: "2h 49m",
    posterUrl: "https://picsum.photos/seed/interstellar/400/600",
    backdropUrl: "https://picsum.photos/seed/space/1920/1080",
    fileSize: "4.2 GB",
    quality: "4K",
    cast: ["Matthew McConaughey", "Anne Hathaway", "Jessica Chastain"],
    trailerUrl: "https://www.youtube.com/embed/zSWdZVtXT7E",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    type: "movie"
  },
  {
    id: "2",
    title: "The Dark Knight",
    description: "When the menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman must accept one of the greatest psychological and physical tests of his ability to fight injustice.",
    year: 2008,
    genre: ["Action", "Crime", "Drama"],
    rating: 9.0,
    duration: "2h 32m",
    posterUrl: "https://picsum.photos/seed/batman/400/600",
    backdropUrl: "https://picsum.photos/seed/gotham/1920/1080",
    fileSize: "3.8 GB",
    quality: "1080p",
    cast: ["Christian Bale", "Heath Ledger", "Aaron Eckhart"],
    trailerUrl: "https://www.youtube.com/embed/EXeTwQWrcwY",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    type: "movie"
  },
  {
    id: "3",
    title: "Inception",
    description: "A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a C.E.O.",
    year: 2010,
    genre: ["Action", "Sci-Fi", "Adventure"],
    rating: 8.8,
    duration: "2h 28m",
    posterUrl: "https://picsum.photos/seed/inception/400/600",
    backdropUrl: "https://picsum.photos/seed/dream/1920/1080",
    fileSize: "2.5 GB",
    quality: "1080p",
    cast: ["Leonardo DiCaprio", "Joseph Gordon-Levitt", "Elliot Page"],
    trailerUrl: "https://www.youtube.com/embed/YoHD9XEInc0",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    type: "movie"
  },
  {
    id: "s1",
    title: "The Last of Us",
    description: "After a global pandemic destroys civilization, a hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope.",
    year: 2023,
    genre: ["Drama", "Sci-Fi", "Action"],
    rating: 8.8,
    duration: "1 Season",
    posterUrl: "https://picsum.photos/seed/tlou/400/600",
    backdropUrl: "https://picsum.photos/seed/tlou-bg/1920/1080",
    fileSize: "12.4 GB",
    quality: "4K",
    cast: ["Pedro Pascal", "Bella Ramsey"],
    trailerUrl: "https://www.youtube.com/embed/uLtkt8BonwM",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    type: "series",
    seasons: [
      {
        number: 1,
        episodes: [
          { title: "When You're Lost in the Darkness", duration: "1h 21m", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4" },
          { title: "Infected", duration: "53m", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4" }
        ]
      }
    ]
  },
  {
    id: "s2",
    title: "Stranger Things",
    description: "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
    year: 2016,
    genre: ["Drama", "Fantasy", "Horror"],
    rating: 8.7,
    duration: "4 Seasons",
    posterUrl: "https://picsum.photos/seed/stranger/400/600",
    backdropUrl: "https://picsum.photos/seed/upsidedown/1920/1080",
    fileSize: "24.1 GB",
    quality: "4K",
    cast: ["Millie Bobby Brown", "Finn Wolfhard", "Winona Ryder"],
    trailerUrl: "https://www.youtube.com/embed/b9EkMc79ZSU",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    type: "series",
    seasons: [
      {
        number: 1,
        episodes: [
          { title: "Chapter One: The Vanishing of Will Byers", duration: "47m", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4" }
        ]
      }
    ]
  },
  {
    id: "4",
    title: "Dune: Part Two",
    description: "Paul Atreides unites with Chani and the Fremen while on a warpath of revenge against the conspirators who destroyed his family.",
    year: 2024,
    genre: ["Action", "Adventure", "Sci-Fi"],
    rating: 8.9,
    duration: "2h 46m",
    posterUrl: "https://picsum.photos/seed/dune/400/600",
    backdropUrl: "https://picsum.photos/seed/desert/1920/1080",
    fileSize: "5.1 GB",
    quality: "4K",
    cast: ["Timothée Chalamet", "Zendaya", "Rebecca Ferguson"],
    trailerUrl: "https://www.youtube.com/embed/Way9Dexny3w",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    type: "movie"
  },
  {
    id: "5",
    title: "The Matrix",
    description: "A computer hacker learns from mysterious rebels about the true nature of reality and his role in the war against its controllers.",
    year: 1999,
    genre: ["Action", "Sci-Fi"],
    rating: 8.7,
    duration: "2h 16m",
    posterUrl: "https://picsum.photos/seed/matrix/400/600",
    backdropUrl: "https://picsum.photos/seed/code/1920/1080",
    fileSize: "1.8 GB",
    quality: "1080p",
    cast: ["Keanu Reeves", "Laurence Fishburne", "Carrie-Anne Moss"],
    trailerUrl: "https://www.youtube.com/embed/vKQi3bBA1y8",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    type: "movie"
  },
  {
    id: "6",
    title: "Blade Runner 2049",
    description: "Young Blade Runner K's discovery of a long-buried secret leads him to track down former Blade Runner Rick Deckard, who's been missing for thirty years.",
    year: 2017,
    genre: ["Sci-Fi", "Drama", "Mystery"],
    rating: 8.0,
    duration: "2h 44m",
    posterUrl: "https://picsum.photos/seed/bladerunner/400/600",
    backdropUrl: "https://picsum.photos/seed/neon/1920/1080",
    fileSize: "3.2 GB",
    quality: "4K",
    cast: ["Ryan Gosling", "Harrison Ford", "Ana de Armas"],
    trailerUrl: "https://www.youtube.com/embed/gCcx85zbxz4",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    type: "movie"
  },
  {
    id: "s3",
    title: "Breaking Bad",
    description: "A chemistry teacher diagnosed with inoperable lung cancer turns to manufacturing and selling methamphetamine with a former student in order to secure his family's future.",
    year: 2008,
    genre: ["Crime", "Drama", "Thriller"],
    rating: 9.5,
    duration: "5 Seasons",
    posterUrl: "https://picsum.photos/seed/breakingbad/400/600",
    backdropUrl: "https://picsum.photos/seed/desertrv/1920/1080",
    fileSize: "35.2 GB",
    quality: "4K",
    cast: ["Bryan Cranston", "Aaron Paul", "Anna Gunn"],
    trailerUrl: "https://www.youtube.com/embed/HhesaQXLuRY",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    type: "series",
    seasons: [
      {
        number: 1,
        episodes: [
          { title: "Pilot", duration: "58m", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4" }
        ]
      }
    ]
  },
  {
    id: "s4",
    title: "The Mandalorian",
    description: "The travels of a lone bounty hunter in the outer reaches of the galaxy, far from the authority of the New Republic.",
    year: 2019,
    genre: ["Action", "Adventure", "Sci-Fi"],
    rating: 8.7,
    duration: "3 Seasons",
    posterUrl: "https://picsum.photos/seed/mandalorian/400/600",
    backdropUrl: "https://picsum.photos/seed/starwars/1920/1080",
    fileSize: "18.5 GB",
    quality: "4K",
    cast: ["Pedro Pascal", "Carl Weathers", "Giancarlo Esposito"],
    trailerUrl: "https://www.youtube.com/embed/aOC8E8z_ifw",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    type: "series",
    seasons: [
      {
        number: 1,
        episodes: [
          { title: "Chapter 1: The Mandalorian", duration: "39m", videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4" }
        ]
      }
    ]
  },
  {
    id: "mv1",
    title: "Blinding Lights - The Weeknd",
    description: "Official music video for 'Blinding Lights' by The Weeknd.",
    year: 2020,
    genre: ["Music Video", "Pop"],
    rating: 9.8,
    duration: "4m 22s",
    posterUrl: "https://picsum.photos/seed/blindinglights/400/600",
    backdropUrl: "https://picsum.photos/seed/weeknd/1920/1080",
    fileSize: "150 MB",
    quality: "4K",
    cast: ["The Weeknd"],
    trailerUrl: "https://www.youtube.com/embed/4NRXx6U8ABQ",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    type: "music video"
  }
];

export const MOCK_DEVICES: Device[] = [
  { id: "d1", name: "iPhone 15 Pro", type: "mobile", isConnected: true },
  { id: "d2", name: "Samsung T7 SSD", type: "USB Drive", isConnected: true },
  { id: "d3", name: "iPad Air", type: "mobile", isConnected: false }
];

// --- Netflix Components ---

const MovieCard = ({ movie, onSelect, appTheme, isSelectionMode, isSelected, onToggleSelect }: { movie: any, onSelect: (m: any) => void, appTheme: string, key?: any, isSelectionMode?: boolean, isSelected?: boolean, onToggleSelect?: (id: string) => void }) => {
  return (
    <motion.div
      whileHover={!isSelectionMode ? { 
        scale: 1.15,
        zIndex: 50,
        y: -10,
        transition: { duration: 0.3, ease: "easeOut", delay: 0.15 }
      } : { scale: 1.05 }}
      className={cn(
        "relative flex-shrink-0 w-[140px] md:w-[200px] aspect-[2/3] rounded-md overflow-hidden cursor-pointer group shadow-lg transition-all duration-300",
        isSelected ? "ring-4 ring-accent" : "ring-1 ring-transparent hover:ring-white/20",
        !isSelectionMode && "hover:shadow-2xl"
      )}
      onClick={() => isSelectionMode && onToggleSelect ? onToggleSelect(movie.id) : onSelect(movie)}
    >
      <img 
        src={movie.posterUrl} 
        alt={movie.title}
        className={cn(
          "w-full h-full object-cover transition-transform duration-500",
          !isSelectionMode && "group-hover:scale-105"
        )}
        referrerPolicy="no-referrer"
      />
      
      {isSelectionMode && (
        <div className="absolute top-2 left-2 z-20">
          <div className={cn(
            "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors",
            isSelected ? "bg-accent border-accent" : "border-white/50 bg-black/50"
          )}>
            {isSelected && <Check className="w-4 h-4 text-white" />}
          </div>
        </div>
      )}

      {/* Hover Info Overlay */}
      {!isSelectionMode && (
        <div className={cn(
          "absolute inset-0 opacity-0 group-hover:opacity-100 transition-all duration-300 flex flex-col justify-end p-4",
          appTheme === "dark" && "bg-gradient-to-t from-[#141414] via-[#141414]/80 to-transparent",
          appTheme === "classic" && "bg-gradient-to-t from-[#0f172a] via-[#0f172a]/80 to-transparent",
          appTheme === "cinematic" && "bg-gradient-to-t from-[#020617] via-[#020617]/80 to-transparent"
        )}>
          <div className="translate-y-4 group-hover:translate-y-0 transition-transform duration-300 flex flex-col gap-1.5">
            <div className="flex items-center gap-2 mb-1">
              <button className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-black hover:bg-white/80 transition-colors shadow-lg">
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </button>
            </div>
            
            <h4 className="text-sm font-bold truncate uppercase tracking-tight text-white drop-shadow-md">{movie.title}</h4>
            
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <span className="text-white/80 border border-white/40 px-1 rounded-sm text-[8px]">{movie.quality}</span>
              <span className="text-white/90 drop-shadow-md">{movie.duration}</span>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

const ContentRow = ({ title, movies, onSelect, appTheme, isSelectionMode, selectedForTransfer, onToggleSelect }: { title?: string, movies: any[], onSelect: (m: any) => void, appTheme: string, isSelectionMode?: boolean, selectedForTransfer?: Set<string>, onToggleSelect?: (id: string) => void }) => {
  return (
    <div className="space-y-1 px-4 md:px-12">
      {title && (
        <h3 className="text-xl md:text-2xl font-bold text-[#E5E5E5] hover:text-white transition-colors cursor-pointer inline-flex items-center group">
          {title}
          <span className="text-accent text-sm ml-4 font-medium opacity-0 group-hover:opacity-100 transition-opacity">Explore All</span>
          <ChevronRight className="w-5 h-5 ml-1 text-accent opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
        </h3>
      )}
      <div className="relative group/row">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-10 pt-4 -mx-4 px-4 md:-mx-12 md:px-12 scroll-smooth">
          {movies.map((movie) => (
            <MovieCard 
              key={movie.id} 
              movie={movie} 
              onSelect={onSelect} 
              appTheme={appTheme} 
              isSelectionMode={isSelectionMode}
              isSelected={selectedForTransfer?.has(movie.id)}
              onToggleSelect={onToggleSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [localMovies, setLocalMovies] = useState<Movie[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferProgress, setTransferProgress] = useState(0);
  const [transferComplete, setTransferComplete] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<"All" | "movie" | "series" | "music video">("All");
  const [sortBy, setSortBy] = useState<"title" | "year" | "rating">("title");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isScanning, setIsScanning] = useState(false);
  const [localFolderConnected, setLocalFolderConnected] = useState(false);
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [playingVideoUrl, setPlayingVideoUrl] = useState<string | null>(null);
  const [videoType, setVideoType] = useState<"trailer" | "movie">("trailer");
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [appTheme, setAppTheme] = useState<"dark" | "classic" | "cinematic">("dark");
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const [defaultTransferPath, setDefaultTransferPath] = useState("/Movies/CineLink");
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedForTransfer, setSelectedForTransfer] = useState<Set<string>>(new Set());
  const [connectMode, setConnectMode] = useState<"qr" | "scanner">("qr");

  useEffect(() => {
    setConnectMode(isMobile ? "scanner" : "qr");
  }, [isMobile]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // New state for category selection
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showDestinationModal, setShowDestinationModal] = useState(false);

  const [isScrolled, setIsScrolled] = useState(false);
  const [sessionId, setSessionId] = useState<string>("");
  const [deviceId, setDeviceId] = useState<string>("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      setIsAuthenticated(!!user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    // Initialize session and device
    const initFirebase = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      let currentSessionId = urlParams.get("session");
      
      if (!currentSessionId) {
        currentSessionId = Math.random().toString(36).substring(2, 10);
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set("session", currentSessionId);
        window.history.replaceState({}, "", newUrl.toString());
      }
      setSessionId(currentSessionId);

      let currentDeviceId = localStorage.getItem("deviceId");
      if (!currentDeviceId) {
        currentDeviceId = `device-${Math.random().toString(36).substring(2, 10)}`;
        localStorage.setItem("deviceId", currentDeviceId);
      }
      setDeviceId(currentDeviceId);

      // Register this device
      await setDoc(doc(db, `sessions/${currentSessionId}/devices`, currentDeviceId), {
        id: currentDeviceId,
        name: isMobile ? "Mobile Device" : "Desktop PC",
        type: isMobile ? "mobile" : "desktop",
        lastActive: Date.now(),
        sessionId: currentSessionId,
        isConnected: true
      });

      // Listen for movies
      const moviesUnsubscribe = onSnapshot(collection(db, `sessions/${currentSessionId}/movies`), (snapshot) => {
        const syncedMovies: Movie[] = [];
        snapshot.forEach((doc) => {
          syncedMovies.push(doc.data() as Movie);
        });
        setLocalMovies(syncedMovies);
        if (syncedMovies.length > 0) {
          setLocalFolderConnected(true);
        }
      });

      // Listen for devices
      const devicesUnsubscribe = onSnapshot(collection(db, `sessions/${currentSessionId}/devices`), (snapshot) => {
        const syncedDevices: Device[] = [];
        snapshot.forEach((doc) => {
          syncedDevices.push(doc.data() as Device);
        });
        setDevices(syncedDevices);
      });

      // Listen for transfer requests
      const transfersUnsubscribe = onSnapshot(query(collection(db, `sessions/${currentSessionId}/transfers`), where("status", "==", "pending")), (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const transfer = change.doc.data() as TransferRequest;
            // If this device is the PC (desktop), we should handle the transfer
            if (!isMobile && transfer.destinationDeviceId) {
              // Simulate handling transfer
              console.log("Received transfer request:", transfer);
              updateDoc(doc(db, `sessions/${currentSessionId}/transfers`, transfer.id), {
                status: "completed"
              });
              // Show some UI notification here if needed
            }
          }
        });
      });

      return () => {
        moviesUnsubscribe();
        devicesUnsubscribe();
        transfersUnsubscribe();
      };
    };

    let cleanup: (() => void) | undefined;
    initFirebase().then(fn => { cleanup = fn; });
    return () => {
      if (cleanup) cleanup();
    };
  }, [isAuthenticated]);

  const handleLocalFolderConnect = async () => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      if (!isMobile) {
        (input as any).webkitdirectory = true;
      }
      input.multiple = true;
      input.accept = 'video/*';
      input.style.display = 'none';
      document.body.appendChild(input);
      
      input.onchange = async (e: any) => {
        const files = Array.from(e.target.files as FileList).filter(f => f.type.startsWith('video/'));
        if (!files || files.length === 0) {
          document.body.removeChild(input);
          return;
        }
        
        setPendingFiles(files);
        setShowCategoryModal(true);
        document.body.removeChild(input);
      };
      input.click();
    } catch (err) {
      console.error("Error accessing local files:", err);
    }
  };

  const processLocalFiles = async (category: "movie" | "series" | "music video") => {
    setShowCategoryModal(false);
    setIsScanning(true);
    const newLocalMovies: Movie[] = [];
    const seriesMap = new Map<string, Movie>();
    
    // Sort files alphabetically to ensure chronological order for episodes
    const sortedFiles = [...pendingFiles].sort((a, b) => a.name.localeCompare(b.name));
    
    for (const file of sortedFiles) {
      const { duration, thumbnail } = await extractVideoMetadata(file);
      
      const formatDuration = (secs: number) => {
        if (!secs) return "Unknown";
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        if (h > 0) return `${h}h ${m}m`;
        return `${m}m`;
      };

      if (category === "series") {
        const baseTitle = getBaseTitle(file.name);
        if (seriesMap.has(baseTitle)) {
          const existingSeries = seriesMap.get(baseTitle)!;
          if (!existingSeries.seasons) existingSeries.seasons = [{ number: 1, episodes: [] }];
          existingSeries.seasons[0].episodes.push({
            title: file.name.replace(/\.[^/.]+$/, ""),
            duration: formatDuration(duration),
            videoUrl: URL.createObjectURL(file),
            thumbnail: thumbnail
          });
        } else {
          const newSeries: Movie = {
            id: `local-${Math.random().toString(36).substr(2, 9)}`,
            title: baseTitle,
            description: `Local series from your PC.`,
            year: new Date(file.lastModified).getFullYear(),
            genre: ["Local", "Series"],
            rating: 0,
            duration: "1 Season",
            posterUrl: thumbnail,
            backdropUrl: thumbnail,
            fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
            quality: "1080p",
            cast: ["Local User"],
            trailerUrl: "",
            videoUrl: URL.createObjectURL(file), // First episode
            type: "series",
            seasons: [{
              number: 1,
              episodes: [{
                title: file.name.replace(/\.[^/.]+$/, ""),
                duration: formatDuration(duration),
                videoUrl: URL.createObjectURL(file),
                thumbnail: thumbnail
              }]
            }]
          };
          seriesMap.set(baseTitle, newSeries);
          newLocalMovies.push(newSeries);
        }
      } else {
        newLocalMovies.push({
          id: `local-${Math.random().toString(36).substr(2, 9)}`,
          title: file.name.replace(/\.[^/.]+$/, ""),
          description: `Local ${category} from your PC: ${file.name}`,
          year: new Date(file.lastModified).getFullYear(),
          genre: ["Local", category === "music video" ? "Music Video" : "Movie"],
          rating: 0,
          duration: formatDuration(duration),
          posterUrl: thumbnail,
          backdropUrl: thumbnail,
          fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
          quality: "1080p",
          cast: ["Local User"],
          trailerUrl: "",
          videoUrl: URL.createObjectURL(file),
          type: category
        });
      }
    }
    
    setLocalMovies(prev => {
      const updatedPrev = [...prev];
      for (const newSeries of newLocalMovies.filter(m => m.type === "series")) {
        const existingSeriesIndex = updatedPrev.findIndex(m => m.type === "series" && m.title === newSeries.title);
        if (existingSeriesIndex !== -1) {
          const existingSeries = updatedPrev[existingSeriesIndex];
          if (!existingSeries.seasons) existingSeries.seasons = [{ number: 1, episodes: [] }];
          if (newSeries.seasons && newSeries.seasons[0].episodes) {
            existingSeries.seasons[0].episodes.push(...newSeries.seasons[0].episodes);
            // Sort episodes by title to maintain chronological order
            existingSeries.seasons[0].episodes.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
          }
          newLocalMovies.splice(newLocalMovies.indexOf(newSeries), 1);
        } else {
          if (newSeries.seasons && newSeries.seasons[0].episodes) {
            newSeries.seasons[0].episodes.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));
          }
        }
      }
      return [...newLocalMovies, ...updatedPrev];
    });
    setLocalFolderConnected(true);
    setIsScanning(false);
    setPendingFiles([]);
  };

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const allGenres = Array.from(new Set(movies.flatMap(m => m.genre)));
  const quickGenres = allGenres.filter(g => g !== "Local").slice(0, 3);

  const allAvailableMovies = [...localMovies, ...movies];
  const featuredMovie = allAvailableMovies.find(m => activeCategory === "All" || m.type === activeCategory) || allAvailableMovies[0];

  const filteredMovies = allAvailableMovies
    .filter(movie => {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = 
        !searchQuery ||
        movie.title.toLowerCase().includes(searchLower) ||
        movie.genre.some(g => g.toLowerCase().includes(searchLower)) ||
        (movie.quality && movie.quality.toLowerCase().includes(searchLower));
        
      const matchesCategory = activeCategory === "All" || movie.type === activeCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === "title") {
        comparison = a.title.localeCompare(b.title);
      } else if (sortBy === "year") {
        comparison = a.year - b.year;
      } else if (sortBy === "rating") {
        comparison = a.rating - b.rating;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

  const handleTransfer = () => {
    if (!selectedMovie) return;
    setShowDestinationModal(true);
  };

  const handleBulkTransfer = () => {
    if (selectedForTransfer.size === 0) return;
    setShowDestinationModal(true);
  };

  const confirmTransfer = async (destinationDeviceId: string) => {
    setShowDestinationModal(false);
    setIsTransferring(true);
    setTransferProgress(0);
    setTransferComplete(false);
    
    const movieIds = selectedForTransfer.size > 0 
      ? Array.from(selectedForTransfer) 
      : (selectedMovie ? [selectedMovie.id] : []);

    if (sessionId && movieIds.length > 0) {
      const transferId = `transfer-${Math.random().toString(36).substring(2, 10)}`;
      await setDoc(doc(db, `sessions/${sessionId}/transfers`, transferId), {
        id: transferId,
        sessionId,
        movieIds,
        destinationDeviceId,
        status: "pending",
        createdAt: Date.now()
      });
    }

    const interval = setInterval(() => {
      setTransferProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTransferComplete(true);
          setTimeout(() => {
            setIsTransferring(false);
            setTransferComplete(false);
            setTransferProgress(0);
            setSelectedForTransfer(new Set());
            setIsSelectionMode(false);
            setSelectedMovie(null);
          }, 3000);
          return 100;
        }
        return prev + 5;
      });
    }, 100);
  };

  const toggleSelection = (movieId: string) => {
    setSelectedForTransfer(prev => {
      const newSet = new Set(prev);
      if (newSet.has(movieId)) {
        newSet.delete(movieId);
      } else {
        newSet.add(movieId);
      }
      return newSet;
    });
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full space-y-8 text-center">
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center shadow-lg shadow-accent/20">
              <Play className="w-6 h-6 text-white fill-current" />
            </div>
            <span className="text-3xl font-black tracking-tighter">Cine<span className="text-accent">Link</span></span>
          </div>
          <h1 className="text-2xl font-bold">Welcome to CineLink</h1>
          <p className="text-white/60">Sign in to sync your movies and devices across your local network.</p>
          <Button 
            onClick={signIn} 
            className="w-full h-14 text-lg font-bold bg-accent hover:bg-accent/90 text-white rounded-xl"
          >
            Sign In with Google
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "min-h-screen text-white selection:bg-accent selection:text-white transition-colors duration-700",
      appTheme === "dark" && "bg-[#141414]",
      appTheme === "classic" && "bg-[#0f172a]",
      appTheme === "cinematic" && "bg-[#020617]"
    )}>
      {/* Netflix Navbar */}
      <nav className={cn(
        "fixed top-0 w-full z-[100] transition-colors duration-500 px-4 md:px-12 py-4 flex items-center justify-between",
        isScrolled ? (
          appTheme === "dark" ? "bg-[#141414] shadow-xl" :
          appTheme === "classic" ? "bg-[#0f172a] shadow-xl" :
          "bg-[#020617] shadow-xl"
        ) : "bg-gradient-to-b from-black/70 to-transparent"
      )}>
        <div className="flex items-center gap-8">
          <h1 className="text-3xl font-black tracking-tighter text-accent cursor-pointer drop-shadow-[0_0_10px_rgba(229,9,20,0.5)]">CINELINK</h1>
          <div className="hidden lg:flex items-center gap-5 text-sm font-medium text-white/90">
            <button 
              className={cn("transition-colors", activeCategory === "All" ? "text-white font-bold" : "hover:text-white/70")}
              onClick={() => setActiveCategory("All")}
            >Home</button>
            <button 
              className={cn("transition-colors", activeCategory === "movie" ? "text-white font-bold" : "hover:text-white/70")}
              onClick={() => setActiveCategory("movie")}
            >Movies</button>
            <button 
              className={cn("transition-colors", activeCategory === "series" ? "text-white font-bold" : "hover:text-white/70")}
              onClick={() => setActiveCategory("series")}
            >Series</button>
            <button 
              className={cn("transition-colors", activeCategory === "music video" ? "text-white font-bold" : "hover:text-white/70")}
              onClick={() => setActiveCategory("music video")}
            >Music Videos</button>
            <button 
              className={cn("hover:text-white/70 transition-colors flex items-center gap-1", localFolderConnected && "text-accent")}
              onClick={handleLocalFolderConnect}
            >
              {isScanning ? <div className="w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin" /> : <Usb className="w-4 h-4" />}
              {localFolderConnected ? "PC Disk Connected" : "Connect PC Disk"}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-4 md:gap-6">
          {/* Desktop Tools */}
          <div className="hidden lg:flex items-center gap-4 md:gap-6">
            <button 
              className={cn("text-white/90 hover:text-white transition-colors relative", isSelectionMode && "text-accent")}
              onClick={() => {
                setIsSelectionMode(!isSelectionMode);
                if (isSelectionMode) setSelectedForTransfer(new Set());
              }}
              title="Select multiple files for transfer"
            >
              <CheckSquare className="w-5 h-5" />
            </button>
            <div className="relative flex items-center group">
              <Search className="w-5 h-5 cursor-pointer z-10" />
              <input 
                type="text" 
                placeholder="Titles, people, genres"
                className="absolute right-0 w-0 group-hover:w-64 transition-all duration-300 bg-black/90 border border-white/20 rounded-full pl-10 pr-4 py-1.5 text-sm focus:outline-none opacity-0 group-hover:opacity-100 z-0"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <button 
              className="text-white/90 hover:text-white transition-colors"
              onClick={() => setShowSettingsModal(true)}
            >
              <Filter className="w-5 h-5" />
            </button>
          </div>

          <button 
            className="text-white/90 hover:text-white transition-colors relative"
            onClick={() => setShowConnectModal(true)}
            title={isMobile ? "Connect to PC" : "Connect to Smartphone"}
          >
            <MonitorSmartphone className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-accent rounded-full animate-pulse" />
          </button>
          <Bell className="w-5 h-5 cursor-pointer hidden sm:block" />
          <div className="w-8 h-8 rounded bg-accent flex items-center justify-center font-bold text-xs cursor-pointer">
            CM
          </div>
          <Menu className="w-6 h-6 lg:hidden cursor-pointer" onClick={() => setIsMobileMenuOpen(true)} />
        </div>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            className="fixed inset-0 z-[200] bg-[#141414] p-6 flex flex-col gap-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-accent">Menu</h2>
              <X className="w-6 h-6 cursor-pointer" onClick={() => setIsMobileMenuOpen(false)} />
            </div>
            
            <div className="flex flex-col gap-4 mt-8">
              <div className="relative flex items-center">
                <Search className="w-5 h-5 absolute left-3 text-white/50" />
                <input 
                  type="text" 
                  placeholder="Search titles, genres..."
                  className="w-full bg-white/10 border border-white/20 rounded-lg pl-10 pr-4 py-3 text-sm focus:outline-none text-white"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <button 
                className={cn("flex items-center gap-3 p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-colors", isSelectionMode && "text-accent border border-accent")}
                onClick={() => {
                  setIsSelectionMode(!isSelectionMode);
                  if (isSelectionMode) setSelectedForTransfer(new Set());
                  setIsMobileMenuOpen(false);
                }}
              >
                <CheckSquare className="w-5 h-5" />
                <span className="font-medium">Multi-select Mode</span>
              </button>

              <button 
                className="flex items-center gap-3 p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                onClick={() => {
                  setShowSettingsModal(true);
                  setIsMobileMenuOpen(false);
                }}
              >
                <Filter className="w-5 h-5" />
                <span className="font-medium">Filters</span>
              </button>

              <button 
                className="flex items-center gap-3 p-4 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                onClick={() => {
                  handleLocalFolderConnect();
                  setIsMobileMenuOpen(false);
                }}
              >
                <Usb className="w-5 h-5" />
                <span className="font-medium">Connect PC Disk</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      {!selectedMovie && (
        allAvailableMovies.length === 0 ? (
          <main className="relative z-10 pt-32 pb-20 px-4 md:px-12 min-h-screen flex flex-col items-center justify-center text-center">
            <div className="max-w-md space-y-6">
              <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-8">
                <Usb className="w-12 h-12 text-accent" />
              </div>
              <h2 className="text-3xl font-bold text-white">No Media Found</h2>
              <p className="text-white/60 text-lg">
                Connect your PC disk to scan and add local movies, series, and music videos to your library.
              </p>
              <Button 
                className="bg-accent hover:bg-accent/90 text-white font-bold px-8 py-6 rounded-full text-lg shadow-lg shadow-accent/20 w-full"
                onClick={handleLocalFolderConnect}
                disabled={isScanning}
              >
                {isScanning ? (
                  <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto" />
                ) : (
                  <>
                    <Usb className="w-6 h-6 mr-3" /> Connect PC Disk
                  </>
                )}
              </Button>
            </div>
          </main>
        ) : searchQuery ? (
          <main className="relative z-10 pt-32 pb-20 px-4 md:px-12 min-h-screen">
            <h2 className="text-2xl font-bold mb-8 text-white/90">
              Search Results for "{searchQuery}"
            </h2>
            {filteredMovies.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 md:gap-6">
                {filteredMovies.map(movie => (
                  <MovieCard 
                    key={movie.id} 
                    movie={movie} 
                    onSelect={setSelectedMovie} 
                    appTheme={appTheme}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedForTransfer.has(movie.id)}
                    onToggleSelect={toggleSelection}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Search className="w-16 h-16 text-white/20 mb-4" />
                <p className="text-xl text-white/60">No movies found matching your criteria.</p>
                <p className="text-sm text-white/40 mt-2">Try searching by title, genre (e.g., "Action", "Sci-Fi"), or quality (e.g., "4K", "1080p").</p>
              </div>
            )}
          </main>
        ) : (
          <>
            {/* Hero Section (Netflix Billboard) */}

          <section className="relative h-[85vh] md:h-[95vh] w-full overflow-hidden">
            <div className="absolute inset-0">
              <img 
                src={featuredMovie.backdropUrl} 
                alt={featuredMovie.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className={cn(
                "absolute inset-0 bg-gradient-to-r via-transparent to-transparent",
                appTheme === "dark" && "from-[#141414]",
                appTheme === "classic" && "from-[#0f172a]",
                appTheme === "cinematic" && "from-[#020617]"
              )} />
              <div className={cn(
                "absolute inset-0 bg-gradient-to-t via-transparent to-black/30",
                appTheme === "dark" && "from-[#141414]",
                appTheme === "classic" && "from-[#0f172a]",
                appTheme === "cinematic" && "from-[#020617]"
              )} />
            </div>

            <div className="absolute inset-0 flex flex-col justify-center px-4 md:px-12 pt-20">
              <motion.div 
                initial={{ opacity: 0, x: -50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.8 }}
                className="max-w-2xl"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-6 h-6 bg-accent rounded-sm flex items-center justify-center font-black text-[10px]">N</div>
                  <span className="text-xs font-bold tracking-[0.3em] text-white/60 uppercase">Series</span>
                </div>
                <h1 className="text-6xl md:text-8xl font-black tracking-tighter mb-6 text-glow leading-none uppercase">
                  {featuredMovie.title}
                </h1>
                <div className="flex items-center gap-4 mb-6 text-sm">
                  <span className="flex items-center gap-1 text-green-500 font-bold">
                    98% Match
                  </span>
                  <span className="text-white/60 font-medium">{featuredMovie.year}</span>
                  <Badge variant="outline" className="border-white/40 text-white/80 rounded-sm px-1.5 py-0 h-5 text-[10px]">{featuredMovie.quality}</Badge>
                  <span className="text-white/60 font-medium">{featuredMovie.duration}</span>
                </div>
                <p className="text-lg md:text-xl text-white/90 mb-8 leading-snug font-medium drop-shadow-lg line-clamp-3">
                  {featuredMovie.description}
                </p>
                <div className="flex items-center gap-3">
                  <Button 
                    size="lg" 
                    className="bg-white hover:bg-white/80 text-black px-8 rounded font-bold text-lg h-12"
                    onClick={() => {
                      setSelectedMovie(featuredMovie);
                      setPlayingVideoUrl(featuredMovie.videoUrl);
                      setVideoType("movie");
                      setShowVideoPlayer(true);
                    }}
                  >
                    <Play className="w-6 h-6 mr-2 fill-current" /> Play
                  </Button>
                  <Button 
                    size="lg" 
                    className="bg-white/30 hover:bg-white/20 backdrop-blur-md text-white px-8 rounded font-bold text-lg h-12"
                    onClick={() => setSelectedMovie(featuredMovie)}
                  >
                    <Info className="w-6 h-6 mr-2" /> More Info
                  </Button>
                  <Button 
                    size="lg" 
                    className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-8 rounded font-bold text-lg h-12 border border-white/20"
                    onClick={handleLocalFolderConnect}
                  >
                    <Usb className="w-6 h-6 mr-2" /> Connect PC Storage
                  </Button>
                </div>
              </motion.div>
            </div>
          </section>

          {/* Content Rows */}
          <main className="relative z-10 -mt-32 pb-20 space-y-12 overflow-hidden">
            {localMovies.length > 0 && activeCategory === "All" && (
              <ContentRow movies={localMovies} onSelect={setSelectedMovie} appTheme={appTheme} isSelectionMode={isSelectionMode} selectedForTransfer={selectedForTransfer} onToggleSelect={toggleSelection} />
            )}
            
            {(activeCategory === "All" || activeCategory === "movie") && (
              <ContentRow movies={movies.filter(m => m.type === "movie")} onSelect={setSelectedMovie} appTheme={appTheme} isSelectionMode={isSelectionMode} selectedForTransfer={selectedForTransfer} onToggleSelect={toggleSelection} />
            )}
            
            {(activeCategory === "All" || activeCategory === "series") && (
              <ContentRow movies={movies.filter(m => m.type === "series")} onSelect={setSelectedMovie} appTheme={appTheme} isSelectionMode={isSelectionMode} selectedForTransfer={selectedForTransfer} onToggleSelect={toggleSelection} />
            )}
            
            {(activeCategory === "All" || activeCategory === "music video") && (
              <ContentRow movies={movies.filter(m => m.type === "music video")} onSelect={setSelectedMovie} appTheme={appTheme} isSelectionMode={isSelectionMode} selectedForTransfer={selectedForTransfer} onToggleSelect={toggleSelection} />
            )}
          </main>
        </>
      ))}

      {/* Bulk Transfer Action Bar */}
      <AnimatePresence>
        {isSelectionMode && selectedForTransfer.size > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] bg-[#2a2a2a] border border-white/10 shadow-2xl rounded-full px-6 py-3 flex items-center gap-6"
          >
            <span className="font-bold text-white">{selectedForTransfer.size} selected</span>
            <div className="w-px h-6 bg-white/20" />
            <Button 
              className="bg-accent hover:bg-accent/90 text-white rounded-full font-bold px-6"
              onClick={handleBulkTransfer}
              disabled={isTransferring}
            >
              <Download className="w-4 h-4 mr-2" /> Transfer to Device
            </Button>
            <Button 
              variant="ghost" 
              className="rounded-full hover:bg-white/10 text-white/70"
              onClick={() => {
                setIsSelectionMode(false);
                setSelectedForTransfer(new Set());
              }}
              disabled={isTransferring}
            >
              Cancel
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Netflix-style Detail Page */}
      {selectedMovie && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="relative min-h-screen z-50 bg-inherit"
        >
          {/* Header Image (Full Page Style) */}
          <div className="relative h-[85vh] w-full">
            <img 
              src={selectedMovie.backdropUrl} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className={cn(
              "absolute inset-0 bg-gradient-to-t via-transparent to-transparent",
              appTheme === "dark" && "from-[#141414]",
              appTheme === "classic" && "from-[#0f172a]",
              appTheme === "cinematic" && "from-[#020617]"
            )} />
            <div className={cn(
              "absolute inset-0 bg-gradient-to-r via-transparent to-transparent",
              appTheme === "dark" && "from-[#141414]/80",
              appTheme === "classic" && "from-[#0f172a]/80",
              appTheme === "cinematic" && "from-[#020617]/80"
            )} />
            
            <div className="absolute bottom-20 left-4 md:left-12 right-4 md:right-12">
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="max-w-4xl"
              >
                <h2 className="text-6xl md:text-8xl font-black mb-6 uppercase tracking-tighter text-glow">
                  {selectedMovie.title}
                </h2>
                <div className="flex items-center gap-4 mb-6 text-lg">
                  <span className="flex items-center gap-1 text-green-500 font-bold">
                    98% Match
                  </span>
                  <span className="text-white/80 font-medium">{selectedMovie.year}</span>
                  <Badge variant="outline" className="border-white/40 text-white/80 rounded-sm px-2 py-0.5 text-xs">{selectedMovie.quality}</Badge>
                  <span className="text-white/80 font-medium">{selectedMovie.duration}</span>
                </div>
                <p className="text-xl md:text-2xl text-white/90 mb-10 leading-relaxed font-medium drop-shadow-lg max-w-3xl">
                  {selectedMovie.description}
                </p>
                <div className="flex items-center gap-6">
                  <Button 
                    className="bg-white hover:bg-white/80 text-black px-12 rounded font-bold h-14 text-xl"
                    onClick={() => {
                      setPlayingVideoUrl(selectedMovie.videoUrl);
                      setVideoType("movie");
                      setShowVideoPlayer(true);
                    }}
                  >
                    <Play className="w-8 h-8 mr-3 fill-current" /> Play
                  </Button>
                  <button className="w-14 h-14 rounded-full border-2 border-white/40 flex items-center justify-center hover:border-white hover:bg-white/10 transition-all bg-black/20 backdrop-blur-sm">
                    <Plus className="w-8 h-8" />
                  </button>
                  <button className="w-14 h-14 rounded-full border-2 border-white/40 flex items-center justify-center hover:border-white hover:bg-white/10 transition-all bg-black/20 backdrop-blur-sm">
                    <ThumbsUp className="w-8 h-8" />
                  </button>
                </div>
              </motion.div>
            </div>
            <Button 
              variant="ghost" 
              className="absolute top-24 left-4 md:left-12 z-50 hover:bg-white/10 backdrop-blur-xl rounded-full text-white transition-all duration-300 flex items-center gap-2 px-4 py-2"
              onClick={() => setSelectedMovie(null)}
            >
              <ChevronRight className="w-6 h-6 rotate-180" />
              <span className="text-lg font-bold">Back to Browse</span>
            </Button>
          </div>

          {/* Content Details */}
          <div className="px-4 md:px-12 py-12 grid grid-cols-1 lg:grid-cols-4 gap-16 relative z-10">
            <div className="lg:col-span-3 space-y-12">
              {selectedMovie.type === "series" && (
                <div className="space-y-10">
                  <div className="flex items-center justify-between border-b border-white/10 pb-6">
                    <h3 className="text-3xl font-bold">Episodes</h3>
                    <div className="text-lg font-medium text-white/60">Season 1</div>
                  </div>
                  <div className="space-y-6">
                    {selectedMovie.seasons?.[0].episodes.map((episode, idx) => (
                      <div 
                        key={idx}
                        className="flex items-center gap-8 p-6 rounded-2xl hover:bg-white/5 transition-all cursor-pointer group border border-transparent hover:border-white/10"
                        onClick={() => {
                          setPlayingVideoUrl(episode.videoUrl);
                          setVideoType("movie");
                          setShowVideoPlayer(true);
                        }}
                      >
                        <span className="text-4xl font-bold text-white/20 w-12">{idx + 1}</span>
                        <div className="relative w-48 md:w-64 aspect-video rounded-xl overflow-hidden flex-shrink-0 shadow-2xl">
                          <img 
                            src={episode.thumbnail || `https://picsum.photos/seed/${selectedMovie.id}-${idx}/400/225`}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                            <Play className="w-12 h-12 fill-white" />
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-center mb-3">
                            <h4 className="text-2xl font-bold">{episode.title}</h4>
                            <span className="text-lg text-white/60">{episode.duration}</span>
                          </div>
                          <p className="text-lg text-white/40 line-clamp-3">Experience the next chapter of this epic journey. A deep dive into the world of {selectedMovie.title}.</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-12">
              <div className="space-y-4">
                <p className="text-lg"><span className="text-white/40">Cast:</span> {selectedMovie.cast.join(", ")}</p>
                <p className="text-lg"><span className="text-white/40">Genres:</span> {selectedMovie.genre.join(", ")}</p>
              </div>

              <div className="p-8 rounded-3xl bg-white/5 border border-white/10 space-y-6 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white/40 uppercase tracking-widest">CineLink Transfer</span>
                  <div className="flex items-center gap-2 text-xs text-green-500 font-bold">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    READY
                  </div>
                </div>
                <Button 
                  className="w-full bg-accent hover:bg-accent/90 text-white h-14 rounded-xl font-bold text-lg shadow-lg shadow-accent/20"
                  onClick={handleTransfer}
                >
                  <Download className="w-5 h-5 mr-3" /> Send to Device
                </Button>
                <p className="text-xs text-white/30 text-center">Fast sync enabled via local network</p>
              </div>
            </div>
          </div>
        </motion.div>
      )}


      {/* Video Player Modal (YouTube Style) */}
      <AnimatePresence>
        {showVideoPlayer && playingVideoUrl && (
          <VideoPlayer 
            url={playingVideoUrl} 
            title={selectedMovie?.title || "Video"} 
            onClose={() => setShowVideoPlayer(false)} 
          />
        )}
      </AnimatePresence>

      {/* Shareit-style Connect Modal */}
      <Dialog open={showConnectModal} onOpenChange={setShowConnectModal}>
        <DialogContent className={cn(
          "max-w-lg border-white/10 p-0 overflow-hidden cinematic-shadow rounded-2xl",
          appTheme === "dark" && "bg-[#181818]",
          appTheme === "classic" && "bg-[#1e293b]",
          appTheme === "cinematic" && "bg-[#0f172a]"
        )}>
          <div className="p-6 sm:p-10 text-center space-y-6 sm:space-y-8">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-black tracking-tighter uppercase">
                {connectMode === "scanner" ? "Connect to PC" : "Connect to Smartphone"}
              </h2>
              <p className="text-sm sm:text-base text-white/60">
                {connectMode === "scanner" 
                  ? "Scan the QR code on your PC screen to establish a secure connection" 
                  : "Scan this QR code with your phone's scanner to access and transfer media"}
              </p>
            </div>

            <div className={cn(
              "relative w-full max-w-[380px] aspect-square mx-auto bg-white shadow-[0_0_50px_rgba(255,255,255,0.1)] flex items-center justify-center overflow-hidden transition-all duration-500",
              connectMode === "qr" ? "p-6 sm:p-10 rounded-[40px]" : "p-0 rounded-3xl"
            )}>
              {/* Scanner Corners - Only show in QR mode for aesthetic or Scanner mode for guidance */}
              <div className="absolute -top-1 -left-1 w-12 h-12 border-t-8 border-l-8 border-[#3b82f6] rounded-tl-3xl z-10" />
              <div className="absolute -top-1 -right-1 w-12 h-12 border-t-8 border-r-8 border-[#3b82f6] rounded-tr-3xl z-10" />
              <div className="absolute -bottom-1 -left-1 w-12 h-12 border-b-8 border-l-8 border-[#3b82f6] rounded-bl-3xl z-10" />
              <div className="absolute -bottom-1 -right-1 w-12 h-12 border-b-8 border-r-8 border-[#3b82f6] rounded-br-3xl z-10" />

              {connectMode === "scanner" ? (
                <QRScanner onScan={(text) => {
                  if (text.includes("?session=")) {
                    window.location.href = text;
                  }
                }} />
              ) : (
                <QRCodeSVG 
                  value={`${window.location.origin}?session=${sessionId}`}
                  size={340}
                  level="H"
                  includeMargin={false}
                  className="w-full h-full"
                />
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-center gap-3 text-xs font-bold text-white/60">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                {connectMode === "scanner" ? "READY TO SCAN..." : "WAITING FOR CONNECTION..."}
              </div>
              {connectMode === "qr" && (
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-left space-y-1">
                  <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Direct Link</p>
                  <p className="text-sm font-mono text-accent truncate">{`${window.location.origin}?session=${sessionId}`}</p>
                </div>
              )}
              
              <Button 
                variant="outline" 
                className="w-full border-white/10 hover:bg-white/5"
                onClick={() => setConnectMode(connectMode === "qr" ? "scanner" : "qr")}
              >
                {connectMode === "qr" ? "Switch to Scanner" : "Switch to QR Code"}
              </Button>
            </div>

            <Button 
              variant="ghost" 
              className="w-full text-white/40 hover:text-white"
              onClick={() => setShowConnectModal(false)}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Category Selection Modal */}
      <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
        <DialogContent className={cn(
          "max-w-md border-white/10 p-0 overflow-hidden cinematic-shadow rounded-2xl",
          appTheme === "dark" && "bg-[#181818]",
          appTheme === "classic" && "bg-[#1e293b]",
          appTheme === "cinematic" && "bg-[#0f172a]"
        )}>
          <div className="p-8 space-y-8">
            <div className="space-y-2 text-center">
              <h2 className="text-2xl font-black tracking-tighter uppercase">Select Category</h2>
              <p className="text-sm text-white/40">Choose a category for the {pendingFiles.length} selected file(s)</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <Button 
                variant="outline" 
                className="h-16 justify-start px-6 border-white/10 hover:bg-white/10 hover:text-white text-lg font-bold"
                onClick={() => processLocalFiles("movie")}
              >
                <Play className="w-6 h-6 mr-4 text-accent" /> Movies
              </Button>
              <Button 
                variant="outline" 
                className="h-16 justify-start px-6 border-white/10 hover:bg-white/10 hover:text-white text-lg font-bold"
                onClick={() => processLocalFiles("series")}
              >
                <ListVideo className="w-6 h-6 mr-4 text-accent" /> Series
              </Button>
              <Button 
                variant="outline" 
                className="h-16 justify-start px-6 border-white/10 hover:bg-white/10 hover:text-white text-lg font-bold"
                onClick={() => processLocalFiles("music video")}
              >
                <Volume2 className="w-6 h-6 mr-4 text-accent" /> Music Videos
              </Button>
            </div>

            <Button 
              variant="ghost" 
              className="w-full text-white/40 hover:text-white"
              onClick={() => {
                setShowCategoryModal(false);
                setPendingFiles([]);
              }}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Application Settings Modal */}
      <Dialog open={showSettingsModal} onOpenChange={setShowSettingsModal}>
        <DialogContent className={cn(
          "max-w-lg border-white/10 p-0 overflow-hidden cinematic-shadow rounded-2xl",
          appTheme === "dark" && "bg-[#181818]",
          appTheme === "classic" && "bg-[#1e293b]",
          appTheme === "cinematic" && "bg-[#0f172a]"
        )}>
          <div className="p-8 space-y-8">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <h2 className="text-2xl font-black tracking-tighter uppercase">Application Settings</h2>
                <p className="text-sm text-white/40">Manage your preferences and transfer settings</p>
              </div>
              <div className="p-3 rounded-xl bg-accent/10 border border-accent/20">
                <Filter className="w-6 h-6 text-accent" />
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-xs font-bold text-white/40 uppercase tracking-widest">UI Theme</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: "dark", label: "Netflix Dark", color: "bg-[#141414]" },
                    { id: "classic", label: "Midnight Blue", color: "bg-[#0f172a]" },
                    { id: "cinematic", label: "Deep Space", color: "bg-[#020617]" }
                  ].map((theme) => (
                    <button
                      key={theme.id}
                      onClick={() => setAppTheme(theme.id as any)}
                      className={cn(
                        "p-3 rounded-xl border transition-all text-left space-y-2",
                        appTheme === theme.id 
                          ? "bg-accent/10 border-accent text-white" 
                          : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10"
                      )}
                    >
                      <div className={cn("w-full h-8 rounded-md border border-white/10", theme.color)} />
                      <p className="text-[10px] font-bold uppercase tracking-wider">{theme.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-bold text-white/40 uppercase tracking-widest">Default Transfer Location</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={defaultTransferPath}
                    onChange={(e) => setDefaultTransferPath(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:border-accent transition-all"
                  />
                  <Monitor className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                </div>
                <p className="text-[10px] text-white/30 italic">Files will be sent to this directory on connected devices by default.</p>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-bold text-white/40 uppercase tracking-widest">Performance</label>
                <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold">High-Speed Transfer</p>
                    <p className="text-[10px] text-white/40">Enable multi-threaded data sync</p>
                  </div>
                  <div className="w-10 h-6 bg-accent rounded-full relative cursor-pointer">
                    <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow-md" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button 
                className="flex-1 bg-accent hover:bg-accent/90 text-white font-bold h-12 rounded-xl"
                onClick={() => setShowSettingsModal(false)}
              >
                Save Changes
              </Button>
              <Button 
                variant="outline"
                className="flex-1 border-white/10 hover:bg-white/5 text-white font-bold h-12 rounded-xl"
                onClick={() => setShowSettingsModal(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Destination Selection Modal */}
      <Dialog open={showDestinationModal} onOpenChange={setShowDestinationModal}>
        <DialogContent className={cn(
          "max-w-md border-white/10 p-0 overflow-hidden cinematic-shadow rounded-2xl",
          appTheme === "dark" && "bg-[#181818]",
          appTheme === "classic" && "bg-[#1e293b]",
          appTheme === "cinematic" && "bg-[#0f172a]"
        )}>
          <div className="p-8 space-y-8">
            <div className="space-y-2 text-center">
              <h2 className="text-2xl font-black tracking-tighter uppercase">Select Destination</h2>
              <p className="text-sm text-white/40">Choose a device to send the selected files to</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {devices.filter(d => d.id !== deviceId).map(device => (
                <Button 
                  key={device.id}
                  variant="outline" 
                  className="h-16 justify-start px-6 border-white/10 hover:bg-white/10 hover:text-white text-lg font-bold"
                  onClick={() => confirmTransfer(device.id)}
                >
                  {device.type === "desktop" ? <Monitor className="w-6 h-6 mr-4 text-accent" /> : <Smartphone className="w-6 h-6 mr-4 text-accent" />}
                  {device.name}
                </Button>
              ))}
              {devices.filter(d => d.id !== deviceId).length === 0 && (
                <div className="text-center text-white/40 py-4">
                  No other devices connected to this session.
                </div>
              )}
            </div>

            <Button 
              variant="ghost" 
              className="w-full text-white/40 hover:text-white"
              onClick={() => setShowDestinationModal(false)}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transfer Overlay */}
      <AnimatePresence>
        {isTransferring && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-background/90 backdrop-blur-2xl flex items-center justify-center p-6"
          >
            <div className="max-w-md w-full text-center">
              <div className="relative w-32 h-32 mx-auto mb-8">
                <div className="absolute inset-0 border-4 border-white/5 rounded-full" />
                <svg className="w-full h-full -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="60"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeDasharray={377}
                    strokeDashoffset={377 - (377 * transferProgress) / 100}
                    className="text-accent transition-all duration-300 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  {transferComplete ? (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <CheckCircle2 className="w-12 h-12 text-green-500" />
                    </motion.div>
                  ) : (
                    <span className="text-2xl font-bold">{transferProgress}%</span>
                  )}
                </div>
              </div>

              <h2 className="text-2xl font-bold mb-2">
                {transferComplete ? "Transfer Complete" : "High-Speed Cable Transfer"}
              </h2>
              <p className="text-white/40 mb-8">
                {transferComplete 
                  ? `${selectedMovie?.title} has been sent to your iPhone 15 Pro via cable.` 
                  : `Sending ${selectedMovie?.title} through the connected USB-C cable...`}
              </p>

              {!transferComplete && (
                <div className="flex flex-col gap-6">
                  <div className="flex items-center justify-center gap-8 text-white/40">
                    <div className="flex flex-col items-center gap-2">
                      <Monitor className="w-6 h-6" />
                      <span className="text-[10px] uppercase tracking-widest">PC DISK</span>
                    </div>
                    <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent relative">
                      <motion.div 
                        animate={{ x: ["0%", "100%"] }}
                        transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                        className="absolute top-1/2 -translate-y-1/2 w-8 h-1 bg-accent blur-sm"
                      />
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <Smartphone className="w-6 h-6 text-accent" />
                      <span className="text-[10px] uppercase tracking-widest text-accent">DEVICE</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[10px] text-accent font-bold tracking-[0.2em] animate-pulse">
                    <Cable className="w-3 h-3" /> CABLE LINK ACTIVE • 480 MB/S
                  </div>
                </div>
              )}

              {transferComplete && (
                <Button className="bg-white text-black hover:bg-white/90 px-8 rounded-full" onClick={() => setIsTransferring(false)}>
                  Done
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="mt-20 border-t border-white/5 py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8 text-white/40 text-sm">
          <div className="flex items-center gap-2">
            <Cable className="w-4 h-4" />
            <span className="font-bold tracking-tighter text-white/60">CINELINK v1.0.4</span>
          </div>
          <div className="flex gap-8">
            <a href="#" className="hover:text-white transition-colors">Documentation</a>
            <a href="#" className="hover:text-white transition-colors">Settings</a>
            <a href="#" className="hover:text-white transition-colors">Support</a>
          </div>
          <p>© 2026 CineLink Media Server. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

import { useState, useEffect } from "react";
import { ArrowLeft, Sparkles, BookOpen, Heart, Share2, Printer, ChevronLeft, ChevronRight, X, Play, VolumeX, Volume2, ArrowUpRight, Globe, Upload, Link, Trash2, ExternalLink, FileVideo, Image, Plus, Video } from "lucide-react";
import { Project, AICritique } from "../types";
import { motion, AnimatePresence } from "motion/react";
import ComparisonSlider from "./ComparisonSlider";

interface ProjectDetailProps {
  project: Project;
  allProjects: Project[];
  onBack: () => void;
  onNavigateToProject: (id: string) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onHoverStart?: (label: string) => void;
  onHoverEnd?: () => void;
  onUpdateProject?: (updatedProject: Project) => void;
}

export default function ProjectDetail({
  project,
  allProjects,
  onBack,
  onNavigateToProject,
  favorites,
  onToggleFavorite,
  onHoverStart,
  onHoverEnd,
  onUpdateProject,
}: ProjectDetailProps) {
  const [activeTab, setActiveTab] = useState<'exhibition' | 'technical' | 'materials'>('exhibition');
  const [aiCritique, setAiCritique] = useState<AICritique | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showSlideshow, setShowSlideshow] = useState(false);
  const [slideshowIndex, setSlideshowIndex] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);

  // Exhibition Media Management
  const [localMedia, setLocalMedia] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [uploadType, setUploadType] = useState<'upload' | 'link'>('upload');
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);

  // Link Form State
  const [extUrl, setExtUrl] = useState("");
  const [extTitle, setExtTitle] = useState("");
  const [extCoverUrl, setExtCoverUrl] = useState("");
  const [extCoverFile, setExtCoverFile] = useState<File | null>(null);

  // Sync localMedia when project changes
  useEffect(() => {
    if ((project as any).exhibitionMedia && (project as any).exhibitionMedia.length > 0) {
      setLocalMedia((project as any).exhibitionMedia);
    } else {
      const list: any[] = [];
      if (project.videoUrl) {
        list.push({
          id: "video-main",
          type: "video",
          url: project.videoUrl,
          title: "Cinematic Video Tour",
          platform: "local"
        });
      }
      project.images.forEach((img, i) => {
        list.push({
          id: `image-${i}`,
          type: "image",
          url: img,
          title: `${project.title} Gallery #${i + 1}`,
          platform: "local"
        });
      });
      setLocalMedia(list);
    }
    setActivePlayerId(null);
  }, [project]);

  const saveMediaToDatabase = async (updatedMedia: any[]) => {
    try {
      const updatedProject = {
        ...project,
        exhibitionMedia: updatedMedia,
        images: updatedMedia.filter(m => m.type === 'image' || m.type === 'embed').map(m => m.coverImage || m.url),
        videoUrl: updatedMedia.find(m => m.type === 'video' || m.platform === 'youtube' || m.platform === 'vimeo')?.url || project.videoUrl
      };

      if (onUpdateProject) {
        onUpdateProject(updatedProject);
      }

      await fetch(`/api/projects/${project.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(updatedProject)
      });
    } catch (err: any) {
      console.error("Error saving media:", err);
    }
  };

  const handleLocalUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadStatus(`Uploading ${files.length} file(s)...`);

    try {
      const updatedMedia = [...localMedia];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
        
        const fileData = await base64Promise;
        setUploadStatus(`Uploading ${file.name} (${i + 1}/${files.length})...`);
        
        const response = await fetch("/api/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            fileData,
            fileName: file.name,
            mimeType: file.type
          })
        });

        if (!response.ok) {
          throw new Error(`Upload failed for ${file.name}`);
        }

        const data = await response.json();
        
        updatedMedia.push({
          id: `media-${Date.now()}-${i}`,
          type: file.type.startsWith("video") ? "video" : "image",
          url: data.url,
          title: file.name.split(".")[0].replace(/[-_]/g, " "),
          platform: "local"
        });
      }

      setLocalMedia(updatedMedia);
      await saveMediaToDatabase(updatedMedia);
      setUploadStatus("");
    } catch (err: any) {
      console.error(err);
      alert("Error uploading media: " + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddExternalLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extUrl) return;

    setIsUploading(true);
    try {
      let platform: 'youtube' | 'vimeo' | 'instagram' | 'facebook' | 'tiktok' | 'pinterest' | 'local' = 'local';
      let type: 'image' | 'video' | 'embed' = 'embed';
      
      const urlLower = extUrl.toLowerCase();
      if (urlLower.includes("youtube.com") || urlLower.includes("youtu.be")) {
        platform = "youtube";
        type = "embed";
      } else if (urlLower.includes("vimeo.com")) {
        platform = "vimeo";
        type = "embed";
      } else if (urlLower.includes("instagram.com")) {
        platform = "instagram";
        type = "image";
      } else if (urlLower.includes("facebook.com")) {
        platform = "facebook";
        type = "image";
      } else if (urlLower.includes("tiktok.com")) {
        platform = "tiktok";
        type = "image";
      } else if (urlLower.includes("pinterest.com")) {
        platform = "pinterest";
        type = "image";
      }

      let coverUrl = extCoverUrl || "";

      if (extCoverFile) {
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(extCoverFile);
        });
        const fileData = await base64Promise;

        const response = await fetch("/api/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            fileData,
            fileName: extCoverFile.name,
            mimeType: extCoverFile.type
          })
        });

        if (response.ok) {
          const data = await response.json();
          coverUrl = data.url;
        }
      }

      const updatedMedia = [...localMedia, {
        id: `media-ext-${Date.now()}`,
        type,
        url: extUrl,
        title: extTitle || `${platform.toUpperCase()} Asset`,
        platform,
        originalUrl: extUrl,
        coverImage: coverUrl
      }];

      setLocalMedia(updatedMedia);
      await saveMediaToDatabase(updatedMedia);
      
      setExtUrl("");
      setExtTitle("");
      setExtCoverUrl("");
      setExtCoverFile(null);
      setIsFormOpen(false);
    } catch (err: any) {
      console.error(err);
      alert("Error adding link: " + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteMedia = async (mediaId: string) => {
    if (!window.confirm("Are you sure you want to remove this media item from the exhibit?")) return;
    
    const updatedMedia = localMedia.filter(m => m.id !== mediaId);
    setLocalMedia(updatedMedia);
    await saveMediaToDatabase(updatedMedia);
  };

  const getEmbedUrl = (url: string) => {
    if (!url) return { type: 'direct' as const, embedUrl: '' };

    // YouTube Patterns
    const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/ ]{11})/i);
    if (ytMatch && ytMatch[1]) {
      return { type: 'youtube' as const, embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=0&rel=0` };
    }

    // Vimeo Patterns
    const vimeoMatch = url.match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)(\d+)/i);
    if (vimeoMatch && vimeoMatch[1]) {
      return { type: 'vimeo' as const, embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1` };
    }

    return { type: 'direct' as const, embedUrl: url };
  };

  // Scroll to top on mount or project change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setAiCritique(null);
    setAiError(null);
    setIsPlayingVideo(false);
  }, [project.id]);

  // Handle keyboard navigation for fullscreen gallery
  useEffect(() => {
    if (!showSlideshow) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        handleNextSlide();
      } else if (e.key === "ArrowLeft") {
        handlePrevSlide();
      } else if (e.key === "Escape") {
        setShowSlideshow(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSlideshow, slideshowIndex, project.images]);

  const handleNextSlide = () => {
    setSlideshowIndex((prev) => (prev + 1) % project.images.length);
  };

  const handlePrevSlide = () => {
    setSlideshowIndex((prev) => (prev - 1 + project.images.length) % project.images.length);
  };

  // Trigger server-side Gemini critique
  const handleGenerateCritique = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch(`/api/projects/${project.id}/ai-critique`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        throw new Error("Failed to reach Gemini analytical server");
      }
      const data = await response.json();
      setAiCritique(data);
    } catch (err: any) {
      setAiError(err.message || "An unexpected error occurred during AI analysis.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(`${window.location.origin}/#project-${project.id}`);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const isFavorited = favorites.includes(project.id);

  // Recommendation logic: Pinterest-style recommendations
  // Matches based on category, material overlap, architectural style, and tags
  const getRecommendations = () => {
    const scores = allProjects
      .filter((p) => p.id !== project.id)
      .map((p) => {
        let score = 0;
        // Category weight
        if (p.category === project.category) score += 5;
        // Style weight
        if (p.architecturalStyle === project.architecturalStyle) score += 4;
        // Materials overlap weight
        const materialsOverlap = p.materialPalette.filter((m) => project.materialPalette.includes(m)).length;
        score += materialsOverlap * 3;
        // Tags overlap weight
        const tagsOverlap = p.tags.filter((t) => project.tags.includes(t)).length;
        score += tagsOverlap * 2;
        // Location weight
        if (p.location.split(",").pop()?.trim() === project.location.split(",").pop()?.trim()) {
          score += 2;
        }
        return { project: p, score };
      });

    // Sort descending by score, take top 4
    return scores
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((s) => s.project);
  };

  const recommendedProjects = getRecommendations();

  return (
    <div className="min-h-screen bg-white text-neutral-900 print:bg-white print:text-black">
      {/* Editorial Header Controls */}
      <div className="fixed top-0 left-0 w-full z-40 bg-white/70 backdrop-blur-md border-b border-neutral-100/50 py-4 px-6 md:px-12 flex justify-between items-center print:hidden">
        <button
          onClick={onBack}
          onMouseEnter={() => onHoverStart && onHoverStart("BACK")}
          onMouseLeave={onHoverEnd}
          className="flex items-center gap-2 text-xs font-mono tracking-widest text-neutral-500 hover:text-neutral-900 transition-colors uppercase font-semibold"
        >
          <ArrowLeft size={14} /> Close Exhibit
        </button>

        <div className="flex items-center gap-4">
          {/* Favorite */}
          <button
            onClick={() => onToggleFavorite(project.id)}
            onMouseEnter={() => onHoverStart && onHoverStart(isFavorited ? "REMOVE" : "COLLECT")}
            onMouseLeave={onHoverEnd}
            className={`p-2 rounded-full border transition-all duration-300 ${
              isFavorited
                ? "bg-red-50 border-red-200 text-red-500"
                : "border-neutral-200 hover:border-neutral-800 text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <Heart size={15} fill={isFavorited ? "currentColor" : "none"} />
          </button>

          {/* Share */}
          <button
            onClick={handleShare}
            onMouseEnter={() => onHoverStart && onHoverStart(copiedShare ? "COPIED" : "SHARE")}
            onMouseLeave={onHoverEnd}
            className="p-2 rounded-full border border-neutral-200 hover:border-neutral-800 text-neutral-500 hover:text-neutral-900 transition-all duration-300"
          >
            <Share2 size={15} />
          </button>

          {/* Print / PDF Download */}
          <button
            onClick={handlePrint}
            onMouseEnter={() => onHoverStart && onHoverStart("PRINT PDF")}
            onMouseLeave={onHoverEnd}
            className="p-2 rounded-full border border-neutral-200 hover:border-neutral-800 text-neutral-500 hover:text-neutral-900 transition-all duration-300"
            title="Download PDF Dossier"
          >
            <Printer size={15} />
          </button>
        </div>
      </div>

      {/* Cinematic Hero Section */}
      <div className="relative w-full h-[85vh] overflow-hidden bg-neutral-900 flex items-center justify-center print:h-[500px]">
        {project.videoUrl && isPlayingVideo ? (
          <div className="absolute inset-0 w-full h-full bg-black">
            {(() => {
              const videoInfo = getEmbedUrl(project.videoUrl);
              if (videoInfo.type === 'youtube' || videoInfo.type === 'vimeo') {
                return (
                  <iframe
                    src={videoInfo.embedUrl}
                    title="Project Video"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full object-cover"
                  />
                );
              } else {
                return (
                  <video
                    src={project.videoUrl}
                    autoPlay
                    controls
                    loop
                    className="w-full h-full object-cover"
                  />
                );
              }
            })()}
            <button
              onClick={() => setIsPlayingVideo(false)}
              className="absolute top-24 right-8 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-mono px-4 py-2 rounded uppercase tracking-wider transition-colors z-50"
            >
              Exited Video
            </button>
          </div>
        ) : (
          <>
            <img
              src={project.heroImage}
              alt={project.title}
              className="absolute inset-0 w-full h-full object-cover opacity-90 scale-100 transition-transform duration-[10000ms] ease-out select-none"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/10 to-black/60" />

            {project.videoUrl && (
              <button
                onClick={() => setIsPlayingVideo(true)}
                onMouseEnter={() => onHoverStart && onHoverStart("PLAY")}
                onMouseLeave={onHoverEnd}
                className="absolute z-10 w-20 h-20 rounded-full bg-white/20 hover:bg-white/30 border border-white/40 backdrop-blur-lg flex items-center justify-center text-white transition-all duration-500 hover:scale-110"
              >
                <Play fill="currentColor" size={24} className="ml-1" />
              </button>
            )}

            {/* Floating Title / Meta */}
            <div className="absolute bottom-12 left-6 md:left-16 right-6 text-white max-w-4xl z-20">
              <span className="text-[10px] font-mono uppercase tracking-[0.3em] opacity-80 block mb-3">
                {project.category} // {project.architecturalStyle}
              </span>
              <h1 className="text-4xl md:text-7xl font-sans font-normal tracking-tight leading-none uppercase select-text mb-4">
                {project.title}
              </h1>
              <div className="flex flex-wrap gap-x-8 gap-y-2 text-xs font-mono opacity-80 uppercase tracking-widest">
                <span>Location: {project.location}</span>
                <span>Year: {project.year}</span>
                <span>Area: {project.area}</span>
                <span>Status: {project.status}</span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Main Exhibition Room / Editorial Split Layout */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 md:gap-20">
        
        {/* Left Column: Philosophical Manifestos */}
        <div className="lg:col-span-7 space-y-12">
          {/* Core Description */}
          <section className="space-y-6">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">01 / Curatorial Synopsis</h2>
            <p className="text-xl md:text-2xl font-light text-neutral-800 leading-relaxed font-sans tracking-wide text-justify">
              {project.description}
            </p>
          </section>

          {/* Design Concept */}
          <section className="space-y-6 pt-6 border-t border-neutral-100">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">02 / Tectonic Logic & Concept</h2>
            <p className="text-neutral-600 leading-relaxed text-justify">
              {project.conceptText}
            </p>
          </section>

          {/* Before / After comparison if present */}
          {project.comparisonBeforeImage && project.comparisonAfterImage && (
            <section className="space-y-6 pt-10">
              <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">03 / Space Comparison</h2>
              <div className="rounded-lg overflow-hidden">
                <ComparisonSlider
                  beforeImage={project.comparisonBeforeImage}
                  afterImage={project.comparisonAfterImage}
                  beforeLabel={project.comparisonLabelBefore || "Before"}
                  afterLabel={project.comparisonLabelAfter || "Realized"}
                  onHoverStart={() => onHoverStart && onHoverStart("SLIDE")}
                  onHoverEnd={onHoverEnd}
                />
              </div>
            </section>
          )}

          {/* Dynamic tabs: Drawings vs Construction vs Materials */}
          <section className="pt-12 border-t border-neutral-100">
            <div className="flex border-b border-neutral-100 pb-2 mb-6 gap-6">
              <button
                onClick={() => setActiveTab('exhibition')}
                className={`text-[10px] font-mono uppercase tracking-widest pb-2 transition-colors relative ${
                  activeTab === 'exhibition' ? "text-neutral-900 font-bold" : "text-neutral-400 hover:text-neutral-900"
                }`}
              >
                Exhibition Gallery ({localMedia.length})
                {activeTab === 'exhibition' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-neutral-900" />}
              </button>
              
              {project.drawings && project.drawings.length > 0 && (
                <button
                  onClick={() => setActiveTab('technical')}
                  className={`text-[10px] font-mono uppercase tracking-widest pb-2 transition-colors relative ${
                    activeTab === 'technical' ? "text-neutral-900 font-bold" : "text-neutral-400 hover:text-neutral-900"
                  }`}
                >
                  Technical Blueprints ({project.drawings.length})
                  {activeTab === 'technical' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-neutral-900" />}
                </button>
              )}

              {project.constructionPhotos && project.constructionPhotos.length > 0 && (
                <button
                  onClick={() => setActiveTab('materials')}
                  className={`text-[10px] font-mono uppercase tracking-widest pb-2 transition-colors relative ${
                    activeTab === 'materials' ? "text-neutral-900 font-bold" : "text-neutral-400 hover:text-neutral-900"
                  }`}
                >
                  In-Progress Archive ({project.constructionPhotos.length})
                  {activeTab === 'materials' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-neutral-900" />}
                </button>
              )}
            </div>

            {/* Exhibition Tab (Curated Gallery) */}
            {activeTab === 'exhibition' && (
              <div className="space-y-6">
                {/* 1. Expandable Media Upload and Links Manager Panel */}
                <div className="border border-neutral-200/60 dark:border-zinc-800/80 p-4 rounded-xl bg-neutral-50/50 dark:bg-zinc-900/10">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-[10px] font-mono uppercase tracking-widest text-neutral-500">Exhibition Gallery Manager</h4>
                      <p className="text-[9px] font-mono text-neutral-400 uppercase mt-0.5">Upload high-res images, videos or link platform assets</p>
                    </div>
                    <button
                      onClick={() => setIsFormOpen(!isFormOpen)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white dark:bg-zinc-100 dark:text-neutral-950 hover:opacity-90 transition-opacity text-[9px] font-mono uppercase tracking-wider rounded"
                    >
                      <Plus size={10} /> {isFormOpen ? "Close Panel" : "Add Photos & Videos"}
                    </button>
                  </div>

                  {isFormOpen && (
                    <div className="mt-4 pt-4 border-t border-neutral-200/50 dark:border-zinc-850 space-y-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setUploadType('upload')}
                          className={`flex-1 py-1.5 text-[9px] font-mono uppercase tracking-wider border rounded transition-colors ${
                            uploadType === 'upload'
                              ? "bg-neutral-900 border-neutral-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-black"
                              : "border-neutral-200 dark:border-zinc-800 text-neutral-500 dark:text-zinc-400"
                          }`}
                        >
                          <Upload size={10} className="inline mr-1.5" /> Upload Local Files
                        </button>
                        <button
                          type="button"
                          onClick={() => setUploadType('link')}
                          className={`flex-1 py-1.5 text-[9px] font-mono uppercase tracking-wider border rounded transition-colors ${
                            uploadType === 'link'
                              ? "bg-neutral-900 border-neutral-900 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-black"
                              : "border-neutral-200 dark:border-zinc-800 text-neutral-500 dark:text-zinc-400"
                          }`}
                        >
                          <Link size={10} className="inline mr-1.5" /> Link Social/Platform URL
                        </button>
                      </div>

                      {uploadType === 'upload' ? (
                        <div className="border border-dashed border-neutral-300 dark:border-zinc-800 rounded-xl p-6 text-center bg-white dark:bg-zinc-950/40 hover:bg-neutral-50/20 dark:hover:bg-zinc-900/10 transition-colors relative cursor-pointer">
                          <input
                            type="file"
                            multiple
                            accept="image/*,video/*"
                            onChange={handleLocalUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            disabled={isUploading}
                          />
                          <Upload size={18} className="mx-auto text-neutral-400 mb-2" />
                          <span className="text-[10px] font-mono text-neutral-500 uppercase block">Drag and drop or click to upload files</span>
                          <span className="text-[8px] font-mono text-neutral-400 uppercase mt-1 block">Supports multiple image or video file selection</span>
                        </div>
                      ) : (
                        <form onSubmit={handleAddExternalLink} className="space-y-3 bg-white dark:bg-zinc-950 p-4 rounded-xl border border-neutral-200/50 dark:border-zinc-800/80">
                          <div className="space-y-1">
                            <label className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Social Media / Platform URL</label>
                            <input
                              type="url"
                              required
                              placeholder="e.g., https://www.instagram.com/p/..., YouTube video, Facebook item"
                              value={extUrl}
                              onChange={(e) => setExtUrl(e.target.value)}
                              className="w-full bg-neutral-50 dark:bg-black border border-neutral-200 dark:border-zinc-800 rounded px-3 py-1.5 text-[10px] font-mono text-neutral-800 dark:text-zinc-200 focus:outline-none focus:border-neutral-500"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Asset Label / Title (Optional)</label>
                              <input
                                type="text"
                                placeholder="e.g., Interior Drone Footage"
                                value={extTitle}
                                onChange={(e) => setExtTitle(e.target.value)}
                                className="w-full bg-neutral-50 dark:bg-black border border-neutral-200 dark:border-zinc-800 rounded px-3 py-1.5 text-[10px] font-mono text-neutral-800 dark:text-zinc-200 focus:outline-none"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[8px] font-mono uppercase tracking-wider text-neutral-400 block">Thumbnail Cover Image (Optional)</label>
                              <div className="flex gap-2">
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                      setExtCoverFile(e.target.files[0]);
                                      setExtCoverUrl("");
                                    }
                                  }}
                                  className="flex-1 text-[8px] font-mono file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-[8px] file:font-mono file:bg-neutral-100 file:text-neutral-700 dark:file:bg-zinc-800 dark:file:text-zinc-300"
                                />
                                {extCoverFile && (
                                  <span className="text-[8px] font-mono text-emerald-500 uppercase self-center shrink-0">✓ Loaded</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={isUploading}
                            className="w-full py-1.5 bg-neutral-950 hover:bg-neutral-900 text-white dark:bg-zinc-100 dark:text-black hover:opacity-90 transition-opacity text-[9px] font-mono uppercase tracking-widest rounded font-bold"
                          >
                            Save Platform Asset
                          </button>
                        </form>
                      )}

                      {isUploading && (
                        <div className="flex items-center gap-2 text-[9px] font-mono uppercase text-neutral-500 animate-pulse mt-2 pl-1">
                          <div className="w-2 h-2 rounded-full bg-neutral-400 animate-bounce" />
                          <span>{uploadStatus || "Uploading assets..."}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 2. Pinterest-Style Multi-column Masonry (Responsive & Non-Cropping) */}
                {localMedia.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-neutral-200 rounded-xl space-y-2">
                    <Image size={24} className="mx-auto text-neutral-300" />
                    <p className="text-[10px] font-mono uppercase text-neutral-400">Exhibition Gallery is Empty</p>
                    <p className="text-[9px] font-mono text-neutral-400">Click &apos;Add Photos &amp; Videos&apos; above to customize this gallery space.</p>
                  </div>
                ) : (
                  <div className="columns-1 sm:columns-2 gap-4 [column-fill:auto]">
                    {localMedia.map((item) => {
                      const embedInfo = item.url ? getEmbedUrl(item.url) : { type: 'direct' as const, embedUrl: '' };
                      const isPlayingInline = activePlayerId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="break-inside-avoid mb-4 bg-white dark:bg-zinc-950 border border-neutral-200/50 dark:border-zinc-800/80 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 flex flex-col relative group"
                        >
                          {/* Media Visual Stage */}
                          <div className="relative overflow-hidden w-full h-auto bg-neutral-50 dark:bg-zinc-900/10">
                            {item.type === 'video' && item.platform === 'local' ? (
                              <video
                                src={item.url}
                                controls
                                className="w-full h-auto max-h-[600px] object-contain rounded-t-xl"
                              />
                            ) : item.type === 'embed' && isPlayingInline ? (
                              <div className="relative w-full aspect-video">
                                <iframe
                                  src={embedInfo.embedUrl}
                                  className="absolute inset-0 w-full h-full border-0 rounded-t-xl"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                  allowFullScreen
                                />
                              </div>
                            ) : (
                              <div className="relative cursor-pointer">
                                <img
                                  src={item.coverImage || item.url}
                                  alt={item.title || "Exhibition Media"}
                                  className="w-full h-auto object-contain max-h-[650px] transition-transform duration-700 group-hover:scale-[1.01]"
                                  referrerPolicy="no-referrer"
                                  onClick={() => {
                                    if (item.type === 'embed') {
                                      setActivePlayerId(item.id);
                                    } else {
                                      // Full screen slideshow index lookup
                                      const imgIdxInList = project.images.indexOf(item.url);
                                      if (imgIdxInList !== -1) {
                                        setSlideshowIndex(imgIdxInList);
                                        setShowSlideshow(true);
                                      } else {
                                        setSlideshowIndex(0);
                                        setShowSlideshow(true);
                                      }
                                    }
                                  }}
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors pointer-events-none" />

                                {/* Play overlay indicator */}
                                {(item.type === 'video' || item.type === 'embed') && !isPlayingInline && (
                                  <button
                                    onClick={() => {
                                      if (item.type === 'embed') {
                                        setActivePlayerId(item.id);
                                      }
                                    }}
                                    className="absolute inset-0 m-auto w-10 h-10 rounded-full bg-black/75 hover:bg-black/85 text-white flex items-center justify-center transition-transform hover:scale-110 z-10"
                                  >
                                    <Play size={14} fill="currentColor" className="ml-0.5" />
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Floating Platform Badge */}
                            {item.platform && item.platform !== 'local' && (
                              <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-[8px] font-mono uppercase tracking-wider font-bold bg-white/95 dark:bg-zinc-900/95 shadow-sm text-neutral-800 dark:text-neutral-200 z-10 flex items-center gap-1 border border-neutral-100 dark:border-zinc-800">
                                {item.platform === 'youtube' && <Play size={8} className="text-red-500 shrink-0" />}
                                {item.platform === 'instagram' && <Instagram size={8} className="text-pink-500 shrink-0" />}
                                {item.platform === 'facebook' && <Facebook size={8} className="text-blue-500 shrink-0" />}
                                <span>{item.platform}</span>
                              </div>
                            )}
                          </div>

                          {/* Media Card Details and visit site button */}
                          <div className="p-3 bg-neutral-50/50 dark:bg-zinc-900/20 border-t border-neutral-100 dark:border-zinc-850 flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <h5 className="text-[10px] font-mono font-medium truncate uppercase tracking-tight text-neutral-700 dark:text-zinc-300">
                                {item.title || "Untitled Exhibition Asset"}
                              </h5>
                              <p className="text-[8px] font-mono text-neutral-400 uppercase tracking-widest mt-0.5">
                                {item.type === 'image' ? 'Photograph' : 'Video/Media'} // {item.platform === 'local' ? 'STUDIO' : 'PLATFORM'}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {item.originalUrl && (
                                <a
                                  href={item.originalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 px-2.5 py-1 text-[8px] font-mono font-bold uppercase tracking-widest bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-black rounded transition-colors"
                                >
                                  Visit Site <ArrowUpRight size={8} />
                                </a>
                              )}

                              <button
                                onClick={() => handleDeleteMedia(item.id)}
                                className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                                title="Remove item"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Technical Tab (Blueprint Vector Graphics) */}
            {activeTab === 'technical' && (
              <div className="space-y-8 bg-neutral-50 dark:bg-neutral-900/50 p-6 rounded-lg border border-neutral-100 dark:border-neutral-800">
                <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 block mb-2">Vector Drawings & Spatial Sections</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {project.drawings.map((drawing, idx) => (
                    <div
                      key={idx}
                      className="border border-neutral-200 dark:border-neutral-800 p-4 bg-white dark:bg-black/40 flex items-center justify-center min-h-[220px] rounded"
                      dangerouslySetInnerHTML={{ __html: drawing }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* In-Progress Tab (Construction Photos) */}
            {activeTab === 'materials' && (
              <div className="grid grid-cols-2 gap-4">
                {project.constructionPhotos.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative overflow-hidden h-[240px] bg-neutral-100 border border-neutral-200/40"
                  >
                    <img
                      src={img}
                      alt={`${project.title} construction ${idx}`}
                      className="w-full h-full object-cover grayscale opacity-90"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Rigid Specifications & AI Critic Room */}
        <div className="lg:col-span-5 space-y-12">
          
          {/* Spatial Specs Card */}
          <div className="border border-neutral-200/60 p-8 rounded-xl bg-neutral-50/50 space-y-8">
            <h3 className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400 border-b border-neutral-100 pb-3">Tectonic Specifications</h3>
            
            <div className="grid grid-cols-2 gap-y-6 gap-x-4 text-xs">
              <div>
                <span className="text-neutral-400 block mb-1 font-mono uppercase text-[9px]">Client</span>
                <span className="text-neutral-800 font-medium">{project.client}</span>
              </div>
              
              <div>
                <span className="text-neutral-400 block mb-1 font-mono uppercase text-[9px]">Location</span>
                <span className="text-neutral-800 font-medium">{project.location}</span>
              </div>

              <div>
                <span className="text-neutral-400 block mb-1 font-mono uppercase text-[9px]">Building Scale</span>
                <span className="text-neutral-800 font-medium">{project.area}</span>
              </div>

              <div>
                <span className="text-neutral-400 block mb-1 font-mono uppercase text-[9px]">Completion Year</span>
                <span className="text-neutral-800 font-medium">{project.year}</span>
              </div>

              <div>
                <span className="text-neutral-400 block mb-1 font-mono uppercase text-[9px]">Tectonic Style</span>
                <span className="text-neutral-800 font-medium">{project.architecturalStyle}</span>
              </div>

              <div>
                <span className="text-neutral-400 block mb-1 font-mono uppercase text-[9px]">Project Status</span>
                <span className="text-neutral-800 font-medium">{project.status}</span>
              </div>
            </div>

            {/* Material Chips */}
            <div className="space-y-3 pt-4 border-t border-neutral-100">
              <span className="text-neutral-400 block font-mono uppercase text-[9px]">Material Palette</span>
              <div className="flex flex-wrap gap-2">
                {project.materialPalette.map((mat) => (
                  <span
                    key={mat}
                    className="px-2.5 py-1 text-[10px] font-mono tracking-wide bg-neutral-200/50 text-neutral-700 uppercase"
                  >
                    {mat}
                  </span>
                ))}
              </div>
            </div>

            {/* Team Members */}
            <div className="space-y-2 pt-4 border-t border-neutral-100 text-xs">
              <span className="text-neutral-400 block font-mono uppercase text-[9px]">Atelier Team</span>
              <p className="text-neutral-700 leading-relaxed font-sans">
                {project.team.join(", ")}
              </p>
            </div>

            {/* Awards */}
            {project.awards && project.awards.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-neutral-100 text-xs">
                <span className="text-neutral-400 block font-mono uppercase text-[9px]">Accolades & Distinctions</span>
                <ul className="space-y-1.5">
                  {project.awards.map((award, i) => (
                    <li key={i} className="text-neutral-700 font-sans italic flex items-start gap-2">
                      <span className="text-neutral-300 font-mono">•</span> {award}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* AI-Powered Critique Room (Gemini Full Stack Analysis) */}
          <div className="border border-neutral-200 rounded-xl overflow-hidden shadow-sm">
            <div className="bg-neutral-900 text-white p-6 flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <Sparkles size={16} className="text-neutral-300 animate-pulse" />
                <div>
                  <h4 className="text-xs font-mono uppercase tracking-widest leading-none">Gemini Critique Room</h4>
                  <p className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 mt-1">Autonomous Spatial Review</p>
                </div>
              </div>
              
              {!aiCritique && !aiLoading && (
                <button
                  onClick={handleGenerateCritique}
                  className="px-3 py-1.5 border border-white/20 hover:border-white bg-white/10 hover:bg-white text-[9px] font-mono uppercase tracking-widest text-white hover:text-black transition-all duration-300 rounded"
                >
                  Analyze
                </button>
              )}
            </div>

            <div className="p-6 bg-neutral-50 dark:bg-neutral-950 text-xs text-neutral-600 space-y-6">
              {aiLoading && (
                <div className="py-12 flex flex-col items-center justify-center gap-3">
                  <div className="w-5 h-5 border-2 border-neutral-300 border-t-neutral-900 rounded-full animate-spin" />
                  <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400">Deconstructing space geometry...</span>
                </div>
              )}

              {aiError && (
                <div className="p-3 bg-red-50 text-red-600 font-mono text-[10px] rounded border border-red-100 uppercase">
                  Error: {aiError}
                </div>
              )}

              {!aiCritique && !aiLoading && !aiError && (
                <div className="text-center py-8 space-y-4">
                  <BookOpen size={24} className="mx-auto text-neutral-300" />
                  <p className="font-sans leading-relaxed text-neutral-500">
                    Request an AI architectural critique. Gemini will analyze materials, tectonic joints, environmental behaviors, and structural honesty to synthesize an autonomous peer review.
                  </p>
                </div>
              )}

              {aiCritique && (
                <div className="space-y-6 animate-fade-in text-neutral-700 dark:text-neutral-300">
                  <div className="space-y-2">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 block border-b pb-1">I. Architectural Philosophy</span>
                    <p className="leading-relaxed text-justify font-sans">{aiCritique.philosophy}</p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 block border-b pb-1">II. Spatial Choreography</span>
                    <p className="leading-relaxed text-justify font-sans">{aiCritique.spatialExperience}</p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 block border-b pb-1">III. Material Tectonics</span>
                    <p className="leading-relaxed text-justify font-sans">{aiCritique.materialTectonics}</p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-400 block border-b pb-1">IV. Environmental Integration</span>
                    <p className="leading-relaxed text-justify font-sans">{aiCritique.environmentalIntegration}</p>
                  </div>

                  {aiCritique.curatedRecommendations && (
                    <div className="space-y-3 pt-3 border-t border-dashed">
                      <span className="text-[9px] font-mono uppercase tracking-widest text-neutral-500 block font-bold">Curator Design Directives:</span>
                      <ul className="space-y-2">
                        {aiCritique.curatedRecommendations.map((rec, i) => (
                          <li key={i} className="text-neutral-600 dark:text-neutral-400 leading-relaxed font-sans flex items-start gap-2.5">
                            <span className="text-neutral-400 font-mono text-[10px] mt-0.5">[{i + 1}]</span>
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="text-[8px] font-mono text-neutral-400 pt-4 border-t uppercase tracking-widest text-right">
                    Analyzed via Gemini 3.5 Flash Model
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Projects Exhibit (Pinterest style Recommendation discovery) */}
      <div className="bg-neutral-50 border-t border-neutral-100 py-16 md:py-24 print:hidden">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.3em] text-neutral-400 block mb-2">Pinterest Recommendation Engine</span>
              <h2 className="text-xl md:text-3xl font-sans tracking-tight uppercase font-light">
                Exhibits You May Also Like
              </h2>
            </div>
            <span className="text-xs font-mono text-neutral-400 uppercase tracking-widest">
              Matching Tectonics & Materiality
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {recommendedProjects.map((p) => (
              <div
                key={p.id}
                onClick={() => onNavigateToProject(p.id)}
                onMouseEnter={() => onHoverStart && onHoverStart("OPEN")}
                onMouseLeave={onHoverEnd}
                className="group cursor-pointer space-y-4"
              >
                <div className="relative overflow-hidden h-[300px] bg-neutral-200 rounded-sm">
                  <img
                    src={p.heroImage}
                    alt={p.title}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-3 left-3 bg-white/85 backdrop-blur-md text-[8px] font-mono uppercase tracking-widest px-2 py-1 rounded">
                    {p.category}
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-sans uppercase font-medium tracking-tight text-neutral-800 group-hover:text-neutral-900 transition-colors">
                    {p.title}
                  </h4>
                  <div className="flex justify-between items-center text-[10px] font-mono text-neutral-400 uppercase mt-1">
                    <span>{p.location}</span>
                    <span>{p.year}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Fullscreen slideshow view */}
      <AnimatePresence>
        {showSlideshow && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black flex flex-col justify-between p-6 select-none"
          >
            {/* Gallery Header */}
            <div className="flex justify-between items-center text-white">
              <span className="text-xs font-mono tracking-widest uppercase">
                {project.title} — Slide {slideshowIndex + 1} / {project.images.length}
              </span>
              <button
                onClick={() => setShowSlideshow(false)}
                className="p-2 text-white hover:text-neutral-400 transition-colors"
                aria-label="Close Gallery"
              >
                <X size={20} />
              </button>
            </div>

            {/* Gallery Content */}
            <div className="relative flex-1 flex items-center justify-center px-12">
              <button
                onClick={handlePrevSlide}
                className="absolute left-4 p-3 text-white/50 hover:text-white transition-colors"
                aria-label="Previous Slide"
              >
                <ChevronLeft size={32} />
              </button>

              <motion.img
                key={slideshowIndex}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                src={project.images[slideshowIndex]}
                alt={`${project.title} slideshow slide ${slideshowIndex + 1}`}
                className="max-h-[80vh] max-w-full object-contain"
                referrerPolicy="no-referrer"
              />

              <button
                onClick={handleNextSlide}
                className="absolute right-4 p-3 text-white/50 hover:text-white transition-colors"
                aria-label="Next Slide"
              >
                <ChevronRight size={32} />
              </button>
            </div>

            {/* Gallery Footer instructions */}
            <div className="text-center text-white/40 text-[10px] font-mono uppercase tracking-widest">
              Use Left & Right Arrow keys to navigate. Escape to Exit.
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Video, Film, Download, AlertTriangle, Play, Pause, Volume2, VolumeX, Maximize, Info, ChevronDown, ChevronUp, History, Trash2, Clock, Captions, MessageSquareText, Repeat } from 'lucide-react';
import { ApiKeySelector } from './components/ApiKeySelector';
import { ImageUploader } from './components/ImageUploader';
import { generateVeoVideo, getApiKey } from './services/geminiService';
import { UploadedImage, AspectRatio, GenerationStatus, VideoResult, HistoryItem } from './types';

const App: React.FC = () => {
  // State
  const [apiKeyReady, setApiKeyReady] = useState(!!getApiKey());
  const [startImage, setStartImage] = useState<UploadedImage | undefined>();
  const [endImage, setEndImage] = useState<UploadedImage | undefined>();
  const [prompt, setPrompt] = useState('SHORT FILM — “GENTLE WARMTH”\nFeaturing Abigail & Mercy\nBrand: LUVIRA™ Menstrual Cramp Relief Heat Patch\n\nCinematic, soft lighting, medical wellness aesthetic, comforting atmosphere.');
  const [captionsText, setCaptionsText] = useState('LUVIRA™ - Gentle Warmth, Powerful Relief.');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [renderStart, setRenderStart] = useState<number>(0);
  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [result, setResult] = useState<VideoResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [videoBlobUrl, setVideoBlobUrl] = useState<string | null>(null);
  const [isFetchingVideo, setIsFetchingVideo] = useState(false);

  // History State
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Video Player State
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isCaptionsOn, setIsCaptionsOn] = useState(true);
  const [isLooping, setIsLooping] = useState(true);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showControls, setShowControls] = useState(false);
  const [vttUrl, setVttUrl] = useState<string | null>(null);

  // Load history from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('luvira_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history from local storage", e);
      }
    }
  }, []);

  // Timer for generation
  useEffect(() => {
    let interval: number;
    if (status === GenerationStatus.GENERATING) {
      const startTime = Date.now();
      interval = window.setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    } else {
      setElapsedTime(0);
    }
    return () => clearInterval(interval);
  }, [status]);

  // Handle Video Result and VTT creation
  useEffect(() => {
    if (result) {
      setIsPlaying(true);
      setIsMuted(true);
      setCurrentTime(0);
      setVolume(1);
      
      // Cleanup previous object URL
      if (vttUrl) {
        URL.revokeObjectURL(vttUrl);
        setVttUrl(null);
      }

      // Generate VTT if captions exist
      if (result.captions) {
        const vttContent = `WEBVTT\n\n00:00.000 --> 00:59.000\n${result.captions}`;
        const blob = new Blob([vttContent], { type: 'text/vtt' });
        const url = URL.createObjectURL(blob);
        setVttUrl(url);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // Handle caption toggling on the actual track element
  useEffect(() => {
    if (videoRef.current && videoRef.current.textTracks && videoRef.current.textTracks.length > 0) {
      // mode can be 'disabled', 'hidden', 'showing'
      videoRef.current.textTracks[0].mode = isCaptionsOn ? 'showing' : 'hidden';
    }
  }, [isCaptionsOn, vttUrl, result]);


  // Fetch video blob when result changes
  useEffect(() => {
    const fetchVideo = async () => {
      if (!result?.videoUri) {
        setVideoBlobUrl(null);
        return;
      }

      setIsFetchingVideo(true);
      try {
        const apiKey = getApiKey();
        const response = await fetch(result.videoUri, {
          headers: {
            'x-goog-api-key': apiKey || '',
          },
        });
        
        if (!response.ok) throw new Error(`Failed to fetch video: ${response.statusText}`);
        
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        setVideoBlobUrl(url);
      } catch (err) {
        console.error("Error fetching video blob:", err);
        setError("Failed to load video content. Please check your API key.");
      } finally {
        setIsFetchingVideo(false);
      }
    };

    fetchVideo();

    return () => {
      if (videoBlobUrl) URL.revokeObjectURL(videoBlobUrl);
    };
  }, [result]);

  const addToHistory = (videoResult: VideoResult, currentPrompt: string, currentAspectRatio: AspectRatio, currentCaptions?: string, currentRenderStart?: number) => {
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      prompt: currentPrompt,
      aspectRatio: currentAspectRatio,
      videoUri: videoResult.videoUri,
      captions: currentCaptions,
      renderStart: currentRenderStart,
    };

    const updatedHistory = [newItem, ...history];
    setHistory(updatedHistory);
    try {
      localStorage.setItem('luvira_history', JSON.stringify(updatedHistory));
    } catch (e) {
      console.error("Failed to save history to localStorage", e);
    }
  };

  const deleteHistoryItem = (id: string) => {
    const updatedHistory = history.filter(item => item.id !== id);
    setHistory(updatedHistory);
    localStorage.setItem('luvira_history', JSON.stringify(updatedHistory));
  };

  const clearHistory = () => {
    if (confirm("Are you sure you want to clear all history?")) {
      setHistory([]);
      localStorage.removeItem('luvira_history');
    }
  };

  const handleGenerate = async () => {
    if (!startImage || !endImage) {
      setError("Please upload both Abigail and Mercy images for the best morphing result.");
      return;
    }
    
    setError(null);
    setStatus(GenerationStatus.GENERATING);
    setResult(null);

    try {
      const data = await generateVeoVideo({
        prompt,
        aspectRatio,
        startImage,
        endImage,
        captions: captionsText.trim() ? captionsText : undefined,
        renderStart,
      });
      setResult(data);
      setStatus(GenerationStatus.COMPLETE);
      addToHistory(data, prompt, aspectRatio, captionsText.trim() ? captionsText : undefined, renderStart);
    } catch (err: any) {
      let errorMessage = err.message || "Failed to generate video";
      
      // Handle 403 Permission Denied specifically for Veo
      if (errorMessage.includes("403") || errorMessage.includes("PERMISSION_DENIED") || errorMessage.includes("permission")) {
        errorMessage = "Permission Denied: Your API key does not have access to the Veo video generation model. Please ensure you are using an API key from a paid Google Cloud project with billing enabled, or that your account has been granted access to Veo.";
      }
      
      setError(errorMessage);
      setStatus(GenerationStatus.ERROR);
    }
  };

  const getVideoSrc = (uri: string) => {
    if (!uri) return '';
    const apiKey = getApiKey();
    return `${uri}&key=${apiKey}`;
  };

  // Video Player Handlers
  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
    } else {
      videoRef.current.pause();
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const toggleCaptions = () => {
    setIsCaptionsOn(!isCaptionsOn);
  };

  const toggleLoop = () => {
    setIsLooping(!isLooping);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      if (newVol === 0) {
        setIsMuted(true);
        videoRef.current.muted = true;
      } else {
        setIsMuted(false);
        videoRef.current.muted = false;
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleFullscreen = () => {
    if (playerContainerRef.current) {
      if (!document.fullscreenElement) {
        playerContainerRef.current.requestFullscreen();
      } else {
        document.exitFullscreen();
      }
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  // Helper for History Item VTT
  const createHistoryVtt = (text: string | undefined) => {
    if (!text) return undefined;
    const vttContent = `WEBVTT\n\n00:00.000 --> 00:59.000\n${text}`;
    const blob = new Blob([vttContent], { type: 'text/vtt' });
    return URL.createObjectURL(blob);
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-stone-800 pb-20">
      
      {/* Header */}
      <header className="bg-white border-b border-stone-100 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-rose-600 rounded-lg flex items-center justify-center text-white font-serif font-bold text-xl">
              L
            </div>
            <div>
              <h1 className="brand-font text-xl font-bold text-stone-900 tracking-tight">LUVIRA™</h1>
              <p className="text-[10px] uppercase tracking-widest text-stone-500 font-semibold">Cinematic Studio</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-stone-400 text-xs">
             <span className="flex items-center gap-1"><Video size={14}/> Powered by Veo</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        
        {/* Intro */}
        <section className="mb-10 text-center max-w-2xl mx-auto">
          <h2 className="brand-font text-4xl font-semibold text-stone-800 mb-4">
            Bring <span className="text-rose-600 italic">Gentle Warmth</span> to life.
          </h2>
          <p className="text-stone-600 font-light leading-relaxed">
            Create a seamless cinematic transition between Abigail and Mercy using Google's Veo AI. 
            Upload your campaign assets below to generate a high-fidelity video patch.
          </p>
        </section>

        {/* Configuration Panel */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-12">
          
          {/* Left Column: Assets */}
          <div className="md:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-stone-100">
               <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-stone-800 flex items-center gap-2">
                    <Film size={18} className="text-rose-500"/> Scene Assets
                  </h3>
                  <div className="text-[10px] bg-stone-100 px-2 py-1 rounded-full text-stone-500">Required</div>
               </div>

               <div className="space-y-4">
                 <ImageUploader 
                   label="Scene 1: Abigail (Start)" 
                   image={startImage} 
                   onChange={setStartImage} 
                   required
                 />
                 <div className="flex justify-center -my-2 relative z-10">
                    <div className="bg-stone-200 text-stone-500 p-1 rounded-full border-4 border-white">
                       <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>
                    </div>
                 </div>
                 <ImageUploader 
                   label="Scene 2: Mercy (End)" 
                   image={endImage} 
                   onChange={setEndImage} 
                   required
                 />
               </div>
            </div>

            {!apiKeyReady && <ApiKeySelector onKeySelected={() => setApiKeyReady(true)} />}
          </div>

          {/* Right Column: Controls & Preview */}
          <div className="md:col-span-7 space-y-6">
            
            {/* Prompt Config */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-stone-100 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-stone-800 mb-2">Director's Prompt</label>
                <textarea 
                  className="w-full h-32 p-4 rounded-xl bg-stone-50 border-stone-200 border focus:border-rose-300 focus:ring focus:ring-rose-100 focus:ring-opacity-50 transition-all text-sm text-stone-700 font-medium resize-none"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the movement and atmosphere..."
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-stone-800 mb-2 flex items-center gap-2">
                  <MessageSquareText size={16} className="text-stone-400"/> 
                  <span>Overlay Captions / Subtitles</span>
                  <span className="text-[10px] uppercase bg-stone-100 text-stone-500 px-1.5 rounded">Optional</span>
                </label>
                <input 
                  type="text"
                  className="w-full p-3 rounded-xl bg-stone-50 border-stone-200 border focus:border-rose-300 focus:ring focus:ring-rose-100 focus:ring-opacity-50 transition-all text-sm text-stone-700"
                  value={captionsText}
                  onChange={(e) => setCaptionsText(e.target.value)}
                  placeholder="Enter text to display as subtitles..."
                />
              </div>

              <div className="flex flex-col gap-4 pt-4 border-t border-stone-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">Aspect Ratio</label>
                    <div className="flex bg-stone-100 rounded-lg p-1">
                      <button 
                        onClick={() => setAspectRatio('16:9')}
                        className={`px-3 py-1.5 text-xs rounded-md transition-all ${aspectRatio === '16:9' ? 'bg-white shadow-sm text-rose-600 font-bold' : 'text-stone-500 hover:text-stone-700'}`}
                      >
                        16:9 Landscape
                      </button>
                      <button 
                        onClick={() => setAspectRatio('9:16')}
                        className={`px-3 py-1.5 text-xs rounded-md transition-all ${aspectRatio === '9:16' ? 'bg-white shadow-sm text-rose-600 font-bold' : 'text-stone-500 hover:text-stone-700'}`}
                      >
                        9:16 Portrait
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 w-full">
                    <label className="text-xs font-semibold uppercase tracking-wider text-stone-500 shrink-0">Render Start</label>
                    <div className="flex items-center gap-3 flex-1">
                      <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        step="1"
                        value={renderStart}
                        onChange={(e) => setRenderStart(parseInt(e.target.value))}
                        className="flex-1 h-1.5 bg-stone-100 rounded-lg appearance-none cursor-pointer accent-rose-500"
                      />
                      <input 
                        type="number"
                        min="0"
                        max="1000"
                        value={renderStart}
                        onChange={(e) => setRenderStart(parseInt(e.target.value) || 0)}
                        className="w-16 p-1 text-center text-xs font-bold bg-stone-50 border border-stone-200 rounded-md text-rose-600 focus:outline-none focus:border-rose-300"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 flex items-start gap-3 text-sm">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <div>{error}</div>
              </div>
            )}

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={!apiKeyReady || status === GenerationStatus.GENERATING || !startImage || !endImage}
              className={`
                w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-3 shadow-lg transition-all transform active:scale-[0.98]
                ${(!apiKeyReady || !startImage || !endImage)
                  ? 'bg-stone-200 text-stone-400 cursor-not-allowed shadow-none' 
                  : status === GenerationStatus.GENERATING 
                    ? 'bg-stone-800 text-stone-400 cursor-wait' 
                    : 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-200'
                }
              `}
            >
              {status === GenerationStatus.GENERATING ? (
                <>
                  <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                  <span>Producing Scene ({elapsedTime}s)...</span>
                </>
              ) : (
                <>
                  <Sparkles size={20} />
                  <span>Generate Short Film</span>
                </>
              )}
            </button>
            
            {status === GenerationStatus.GENERATING && (
              <div className="text-center text-xs text-stone-500 animate-pulse">
                Veo video generation typically takes 1-2 minutes. Please do not close this tab.
              </div>
            )}

            {/* Result Area */}
            {status === GenerationStatus.COMPLETE && result && (
              <div className="bg-black rounded-2xl overflow-hidden shadow-2xl ring-4 ring-rose-100 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div 
                  ref={playerContainerRef}
                  className="relative aspect-video bg-stone-900 flex items-center justify-center group"
                  onMouseEnter={() => setShowControls(true)}
                  onMouseLeave={() => setShowControls(false)}
                >
                   <video 
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      loop={isLooping}
                      crossOrigin="anonymous"
                      className="w-full h-full"
                      src={videoBlobUrl || ''}
                      onClick={togglePlay}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onTimeUpdate={handleTimeUpdate}
                      onLoadedMetadata={handleLoadedMetadata}
                      onVolumeChange={(e) => {
                          setVolume(e.currentTarget.volume);
                          setIsMuted(e.currentTarget.muted);
                      }}
                   >
                     {vttUrl && <track kind="subtitles" src={vttUrl} label="English" default={isCaptionsOn} />}
                     Your browser does not support the video tag.
                   </video>

                   {/* Custom Controls Overlay */}
                   <div 
                    className={`
                      absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent transition-opacity duration-300
                      ${showControls || !isPlaying ? 'opacity-100' : 'opacity-0'}
                    `}
                   >
                      <div className="flex flex-col gap-2">
                        {/* Progress Bar */}
                        <div className="relative h-1 bg-white/30 rounded-full cursor-pointer group/slider">
                          <div 
                            className="absolute top-0 left-0 h-full bg-rose-500 rounded-full" 
                            style={{ width: `${(currentTime / duration) * 100}%` }}
                          />
                          <input 
                            type="range" 
                            min="0" 
                            max={duration || 100} 
                            step="0.01"
                            value={currentTime}
                            onChange={handleSeek}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        </div>

                        {/* Controls Row */}
                        <div className="flex items-center justify-between text-white mt-1">
                           <div className="flex items-center gap-4">
                              <button onClick={togglePlay} className="hover:text-rose-400 transition-colors">
                                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                              </button>
                              
                              <div className="flex items-center gap-2 group/volume">
                                <button onClick={toggleMute} className="hover:text-rose-400 transition-colors">
                                  {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
                                </button>
                                <input 
                                  type="range" 
                                  min="0" 
                                  max="1" 
                                  step="0.1"
                                  value={isMuted ? 0 : volume}
                                  onChange={handleVolumeChange}
                                  className="w-0 overflow-hidden group-hover/volume:w-20 transition-all duration-300 h-1 bg-white/30 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
                                />
                              </div>

                              <span className="text-xs font-medium font-mono opacity-80">
                                {formatTime(currentTime)} / {formatTime(duration)}
                              </span>
                           </div>

                           <div className="flex items-center gap-3">
                              {/* Captions Toggle */}
                              {result.captions && (
                                <button 
                                  onClick={toggleCaptions} 
                                  className={`transition-colors ${isCaptionsOn ? 'text-rose-400' : 'text-white hover:text-rose-200'}`}
                                  title={isCaptionsOn ? "Turn off captions" : "Turn on captions"}
                                >
                                  <Captions size={20} />
                                </button>
                              )}

                              {/* Loop Toggle */}
                              <button 
                                onClick={toggleLoop}
                                className={`transition-colors ${isLooping ? 'text-rose-400' : 'text-white hover:text-rose-200'}`}
                                title={isLooping ? "Disable looping" : "Enable looping"}
                              >
                                <Repeat size={20} />
                              </button>

                              <a 
                                href={videoBlobUrl || ''} 
                                download={`Luvira_Gentle_Warmth_${Date.now()}.mp4`}
                                className="hover:text-rose-400 transition-colors"
                                title="Download Video"
                              >
                                <Download size={20} />
                              </a>
                              <button onClick={handleFullscreen} className="hover:text-rose-400 transition-colors">
                                <Maximize size={20} />
                              </button>
                           </div>
                        </div>
                      </div>
                   </div>
                   
                   {/* Big Play Button Overlay (when paused) */}
                   {!isPlaying && (
                     <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                       <div className="bg-black/40 backdrop-blur-sm p-4 rounded-full text-white animate-in fade-in zoom-in duration-300">
                         <Play size={48} fill="currentColor" />
                       </div>
                     </div>
                   )}
                </div>
                
                <div className="bg-stone-900 p-3 flex items-center justify-between border-t border-white/10">
                  <div className="text-white px-1">
                    <h4 className="text-sm font-bold text-white">Gentle Warmth_Cut_01.mp4</h4>
                    <p className="text-xs text-stone-400">Generated with Veo 3</p>
                  </div>
                </div>
              </div>
            )}
            
            {/* Disclaimer */}
            <div className="flex gap-2 p-4 bg-blue-50 text-blue-800 text-xs rounded-xl border border-blue-100">
                <Info size={16} className="shrink-0" />
                <p>
                    <strong>Tip:</strong> For the best results, ensure both Abigail and Mercy are in similar lighting conditions. The AI will morph the start frame into the end frame based on your prompt.
                </p>
            </div>

          </div>
        </div>

        {/* History Section */}
        <section className="border-t border-stone-200 pt-8">
           <div 
             className="flex items-center justify-between cursor-pointer mb-6"
             onClick={() => setIsHistoryOpen(!isHistoryOpen)}
           >
             <h3 className="flex items-center gap-2 text-xl font-semibold text-stone-800 brand-font">
                <History className="text-rose-500" />
                Project History
             </h3>
             <div className="flex items-center gap-4">
                {history.length > 0 && isHistoryOpen && (
                   <button 
                    onClick={(e) => { e.stopPropagation(); clearHistory(); }}
                    className="text-xs text-red-500 hover:text-red-700 font-medium px-3 py-1 rounded hover:bg-red-50 transition-colors"
                   >
                     Clear All
                   </button>
                )}
                {isHistoryOpen ? <ChevronUp className="text-stone-400" /> : <ChevronDown className="text-stone-400" />}
             </div>
           </div>

           {isHistoryOpen && (
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-top-4 duration-500">
                {history.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-stone-400 bg-stone-50 rounded-2xl border border-stone-100 border-dashed">
                    <p>No previous generations found.</p>
                  </div>
                ) : (
                  history.map((item) => {
                    // Create VTT for history items on the fly
                    const itemVttUrl = createHistoryVtt(item.captions);

                    return (
                      <div key={item.id} className="bg-white rounded-xl shadow-sm border border-stone-100 overflow-hidden flex flex-col group hover:shadow-md transition-shadow">
                        {/* Mini Video Player */}
                        <div className="aspect-video bg-stone-900 relative">
                            <video 
                              controls
                              crossOrigin="anonymous"
                              className="w-full h-full object-contain"
                              src={getVideoSrc(item.videoUri)}
                            >
                              {itemVttUrl && <track kind="subtitles" src={itemVttUrl} label="English" default />}
                            </video>
                        </div>
                        
                        {/* Details */}
                        <div className="p-4 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                                    <Clock size={12} />
                                    <span>{formatDate(item.timestamp)}</span>
                                </div>
                                <span className="text-[10px] font-bold px-1.5 py-0.5 bg-stone-100 text-stone-600 rounded">
                                  {item.aspectRatio}
                                </span>
                                {item.renderStart !== undefined && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-rose-50 text-rose-600 rounded">
                                    Start: {item.renderStart}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-stone-700 line-clamp-3 mb-3 italic">
                                "{item.prompt}"
                              </p>
                              {item.captions && (
                                <div className="text-[10px] text-stone-400 flex items-center gap-1 mb-2">
                                  <Captions size={10} /> 
                                  <span className="truncate">{item.captions}</span>
                                </div>
                              )}
                            </div>
                            
                            <div className="flex items-center justify-between pt-3 border-t border-stone-100 mt-2">
                              <a 
                                  href={getVideoSrc(item.videoUri)} 
                                  download={`Luvira_${item.id}.mp4`}
                                  className="text-rose-600 text-xs font-semibold hover:underline flex items-center gap-1"
                              >
                                <Download size={14} /> Download
                              </a>
                              <button 
                                onClick={() => deleteHistoryItem(item.id)}
                                className="text-stone-400 hover:text-red-500 transition-colors p-1"
                                title="Delete from history"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                        </div>
                      </div>
                    );
                  })
                )}
             </div>
           )}
        </section>

      </main>
    </div>
  );
};

export default App;

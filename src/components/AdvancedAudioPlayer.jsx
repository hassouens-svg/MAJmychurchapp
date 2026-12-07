import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, SkipBack, SkipForward, Repeat, Shuffle, AlertCircle, RefreshCw } from 'lucide-react';
import { Slider } from './ui/slider';
import { Button } from './ui/button';

const AdvancedAudioPlayer = ({ 
  src, 
  title = 'Audio', 
  artist = '', 
  coverImage = null,
  onEnded,
  autoPlay = false,
  className = ''
}) => {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoading, setIsLoading] = useState(false); // Start with false - wait for user interaction
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [audioReady, setAudioReady] = useState(false);

  // Detect if mobile/iOS
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

  // Setup audio event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    // Reset states when src changes
    setError(null);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setAudioReady(false);

    const handleLoadedMetadata = () => {
      console.log('Audio metadata loaded, duration:', audio.duration);
      setDuration(audio.duration);
      setIsLoading(false);
      setAudioReady(true);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      onEnded?.();
    };

    const handleError = (e) => {
      console.error('Audio error details:', {
        error: audio.error,
        code: audio.error?.code,
        message: audio.error?.message,
        src: audio.src,
        networkState: audio.networkState,
        readyState: audio.readyState
      });
      
      const errorCode = audio.error?.code;
      let errorMessage = 'Erreur de chargement audio';
      
      switch(errorCode) {
        case 1:
          errorMessage = 'Chargement annulé';
          break;
        case 2:
          errorMessage = 'Erreur réseau - Vérifiez votre connexion';
          break;
        case 3:
          errorMessage = 'Format audio non supporté sur ce navigateur';
          break;
        case 4:
          errorMessage = 'Source audio non trouvée';
          break;
        default:
          // On iOS Safari, sometimes error fires without code
          if (isIOS && !errorCode) {
            errorMessage = 'Appuyez sur lecture pour charger';
            setError(null); // Don't show error, let user try to play
            return;
          }
          errorMessage = 'Erreur de lecture audio';
      }
      
      setError(errorMessage);
      setIsLoading(false);
      setIsPlaying(false);
    };

    const handleCanPlay = () => {
      console.log('Audio can play');
      setIsLoading(false);
      setError(null);
      setAudioReady(true);
    };

    const handleWaiting = () => {
      setIsLoading(true);
    };

    const handlePlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
      setError(null);
    };

    const handleCanPlayThrough = () => {
      console.log('Audio can play through');
      setIsLoading(false);
      setAudioReady(true);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('canplaythrough', handleCanPlayThrough);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('playing', handlePlaying);

    // On desktop, preload metadata. On mobile, wait for user interaction
    if (!isMobile) {
      audio.load();
    }

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('canplaythrough', handleCanPlayThrough);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('playing', handlePlaying);
    };
  }, [src, autoPlay, onEnded, retryCount, isMobile, isIOS]);

  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    setError(null);
    setIsLoading(true);
    if (audioRef.current) {
      audioRef.current.load();
    }
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        setIsLoading(true);
        setError(null);
        
        // For iOS/mobile - important sequence: load THEN play
        // iOS Safari requires user gesture to initiate both load and play
        if (isMobile) {
          // Reset and reload the audio element
          audio.currentTime = 0;
          audio.load();
          
          // Wait a moment for iOS to accept the load in gesture context
          await new Promise(resolve => setTimeout(resolve, 100));
          
          // Now try to play - this should work since we're in gesture context
          try {
            const playPromise = audio.play();
            if (playPromise !== undefined) {
              await playPromise;
            }
            setIsPlaying(true);
            setIsLoading(false);
            setError(null);
          } catch (playErr) {
            console.error('Mobile play error:', playErr);
            // On iOS, first click sometimes doesn't work - show helpful message
            if (playErr.name === 'NotAllowedError') {
              setError('Appuyez à nouveau pour lancer');
              setIsLoading(false);
              // Don't set isPlaying to false, let user try again
            } else if (playErr.name === 'AbortError') {
              // This can happen when load() is interrupted - try again
              setError('Chargement en cours... Réessayez');
              setIsLoading(false);
            } else {
              throw playErr;
            }
          }
        } else {
          // Desktop - simpler flow
          await audio.play();
          setIsPlaying(true);
          setIsLoading(false);
          setError(null);
        }
      }
    } catch (err) {
      console.error('Play error:', err);
      // Provide more helpful error messages
      let errorMsg = 'Impossible de lire l\'audio';
      if (err.name === 'NotAllowedError') {
        errorMsg = 'Autoplay bloqué - appuyez à nouveau';
      } else if (err.name === 'NotSupportedError' || err.message?.includes('format')) {
        errorMsg = 'Format audio non supporté';
      } else if (err.message?.includes('Timeout')) {
        errorMsg = 'Chargement trop long - réessayez';
      }
      setError(errorMsg);
      setIsPlaying(false);
      setIsLoading(false);
    }
  };

  const handleSeek = (value) => {
    const audio = audioRef.current;
    if (!audio) return;
    const newTime = (value[0] / 100) * duration;
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (value) => {
    const audio = audioRef.current;
    if (!audio) return;
    const newVolume = value[0] / 100;
    audio.volume = newVolume;
    setVolume(newVolume);
    setIsMuted(newVolume === 0);
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    
    if (isMuted) {
      audio.volume = volume || 1;
      setIsMuted(false);
    } else {
      audio.volume = 0;
      setIsMuted(true);
    }
  };

  const skip = (seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(duration, audio.currentTime + seconds));
  };

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className={`bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-6 shadow-2xl ${className}`}>
      {/* Audio element - NO crossOrigin for better mobile compatibility */}
      <audio 
        ref={audioRef} 
        src={src} 
        preload={isMobile ? "none" : "metadata"}
      />
      
      {/* Cover & Info */}
      <div className="flex items-center gap-4 mb-6">
        <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg flex-shrink-0">
          {coverImage ? (
            <img src={coverImage} alt={title} className="w-full h-full object-cover rounded-xl" />
          ) : (
            <div className="text-white text-3xl">🎵</div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-white font-bold text-lg truncate">{title}</h3>
          {artist && <p className="text-slate-400 text-sm truncate">{artist}</p>}
          {error && (
            <div className="flex items-center gap-2 mt-1">
              <AlertCircle className="h-3 w-3 text-red-400" />
              <p className="text-red-400 text-xs">{error}</p>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleRetry}
                className="h-5 px-2 text-xs text-slate-400 hover:text-white"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Réessayer
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-4">
        <Slider
          value={[progress]}
          max={100}
          step={0.1}
          onValueChange={handleSeek}
          className="cursor-pointer"
          disabled={isLoading || !!error}
        />
        <div className="flex justify-between text-xs text-slate-400 mt-1">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        {/* Skip Back */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => skip(-10)}
          className="text-slate-400 hover:text-white hover:bg-slate-700/50"
          disabled={isLoading || !!error}
        >
          <SkipBack className="h-5 w-5" />
        </Button>

        {/* Play/Pause */}
        <Button
          onClick={togglePlay}
          className="w-14 h-14 rounded-full bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 shadow-lg shadow-pink-500/30"
          disabled={isLoading}
        >
          {isLoading ? (
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-6 w-6 text-white" fill="white" />
          ) : (
            <Play className="h-6 w-6 text-white ml-1" fill="white" />
          )}
        </Button>

        {/* Skip Forward */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => skip(10)}
          className="text-slate-400 hover:text-white hover:bg-slate-700/50"
          disabled={isLoading || !!error}
        >
          <SkipForward className="h-5 w-5" />
        </Button>
      </div>

      {/* Volume */}
      <div className="flex items-center gap-3 mt-6 px-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleMute}
          className="text-slate-400 hover:text-white hover:bg-slate-700/50 h-8 w-8"
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </Button>
        <Slider
          value={[isMuted ? 0 : volume * 100]}
          max={100}
          step={1}
          onValueChange={handleVolumeChange}
          className="flex-1 cursor-pointer"
        />
      </div>
    </div>
  );
};

export default AdvancedAudioPlayer;

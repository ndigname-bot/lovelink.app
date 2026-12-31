"use client";
import { useState, useEffect, use, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Sparkles, Music, Lock, Unlock, ArrowRight, Image as ImageIcon, Clock, Hourglass, Video, Mail, Volume2, Flag, ShieldAlert, X, Check } from "lucide-react";
import confetti from "canvas-confetti";
import { db } from "../lib/firebase";
import { doc, getDoc, updateDoc, serverTimestamp, collection, query, orderBy, getDocs, where, limit } from "firebase/firestore";
import { PRESET_SONGS } from "./MusicSelector";
import { parseVideoUrl } from "../lib/videoEmbed";
import { extractSafeYouTubeId } from "../lib/security";
import { getSeasonalTemplateById } from "../lib/seasonalTemplates";
import BirthdayBox from "./BirthdayBox";
import BirthdayExperience from "./BirthdayExperience";
import AnniversaryExperience from "./AnniversaryExperience";
import NewYearExperience from "./NewYearExperience";
import FlipCardAlbum from "./FlipCardAlbum";
import CrystalFlower from "./CrystalFlower";

const getThemeStyles = (theme) => {
  switch (theme) {
    case 'midnight':
      return {
        bg: 'bg-gradient-to-br from-slate-950 via-black to-indigo-950',
        text: 'text-indigo-50',
        accentText: 'text-indigo-400',
        accentGradient: 'from-indigo-600 to-blue-500',
        heart: 'text-indigo-500 fill-indigo-500/20',
        glass: 'bg-indigo-950/30 backdrop-blur-2xl',
        border: 'border-indigo-500/20',
        font: 'font-sans',
        particles: ['#4f46e5', '#3b82f6', '#8b5cf6'],
        option: 'border-indigo-500/30 bg-black/40 hover:border-indigo-400 hover:bg-indigo-900/30 hover:shadow-[0_0_25px_rgba(99,102,241,0.25)] text-indigo-50',
        optionDot: 'group-hover:border-indigo-400 group-hover:bg-indigo-500',
        optionHoverText: 'group-hover:text-indigo-200'
      };
    case 'ocean':
      return {
        bg: 'bg-gradient-to-br from-cyan-950 via-teal-950 to-black',
        text: 'text-cyan-50',
        accentText: 'text-cyan-400',
        accentGradient: 'from-teal-500 to-cyan-500',
        heart: 'text-cyan-500 fill-cyan-500/20',
        glass: 'bg-cyan-950/20 backdrop-blur-3xl',
        border: 'border-cyan-500/30',
        font: 'font-sans',
        particles: ['#06b6d4', '#14b8a6', '#3b82f6'],
        option: 'border-cyan-500/30 bg-black/40 hover:border-cyan-400 hover:bg-cyan-900/30 hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] text-cyan-50',
        optionDot: 'group-hover:border-cyan-400 group-hover:bg-cyan-400',
        optionHoverText: 'group-hover:text-cyan-200'
      };
    case 'blush':
    default:
      return {
        bg: 'bg-gradient-to-br from-rose-50 via-white to-pink-50 dark:bg-none dark:bg-[#0a0a0a]',
        text: 'text-slate-900 dark:text-white/90',
        accentText: 'text-rose-600 dark:text-pink-400',
        accentGradient: 'from-pink-500 to-rose-500',
        heart: 'text-pink-500 fill-pink-500/20',
        glass: 'bg-white/85 dark:bg-white/10 backdrop-blur-2xl shadow-[0_20px_50px_rgba(244,63,94,0.08)] dark:shadow-none',
        border: 'border-rose-200/80 dark:border-white/20',
        font: 'font-serif',
        particles: ['#ec4899', '#f43f5e', '#ffffff'],
        option: 'border-rose-200 dark:border-white/10 bg-white/90 dark:bg-black/40 hover:border-pink-500 dark:hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-pink-500/20 hover:shadow-[0_0_25px_rgba(244,63,94,0.2)] text-slate-900 dark:text-white',
        optionDot: 'group-hover:border-pink-500 group-hover:bg-pink-500',
        optionHoverText: 'group-hover:text-pink-600 dark:group-hover:text-pink-200'
      };
  }
};

export default function GiftViewer({ params }) {
  const INTROS = [
    "You have a highly classified digital package from",
    "Someone has been thinking about you a lot... Sender:",
    "Warning: The following message might cause uncontrollable smiling. Sender:",
    "Top Secret clearance required. Authorized by:"
  ];

  const CHEEKY_REWARDS = [
    "Damn right you know it 😉",
    "Okay, I see you... 😏",
    "Lucky guess... or maybe you just love me too much 🙄❤️",
    "You passed the test... this time. 💅",
    "I knew you were obsessed with me. 😂❤️",
    "Look at you, paying attention and stuff! 👏"
  ];

  const unwrappedParams = use(params);
  const giftId = unwrappedParams?.id || "demo-gift";
  const [actualGiftId, setActualGiftId] = useState(giftId);
  
  const [giftData, setGiftData] = useState(null);
  
  // Stages: -2 (Greeting), -1 (Buildup), 0 (Lock), 1 (Q1), 2 (Q2), 3 (Carousel), 4 (Reasons), 5 (Letter)
  const [stage, setStage] = useState(-2); 
  const [activeModal, setActiveModal] = useState(null); 
  const [openEndedText, setOpenEndedText] = useState("");
  const [pressProgress, setPressProgress] = useState(0);
  const [activePhoto, setActivePhoto] = useState(0);
  const [mediaTab, setMediaTab] = useState("photos");
  const [poppedReasons, setPoppedReasons] = useState([false, false, false]);
  const [isOpeningEnvelope, setIsOpeningEnvelope] = useState(false);
  const pressInterval = useRef(null);
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Report Abuse State
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("Harassment or Bullying");
  const [reportDetails, setReportDetails] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingReport(true);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giftId: actualGiftId || giftId,
          reason: reportReason,
          details: reportDetails
        })
      });
      if (!res.ok) throw new Error("Failed to submit report");
      setReportSubmitted(true);
    } catch (err) {
      alert("Error submitting report: " + (err.message || "Please try again"));
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleMediaTabChange = (tab) => {
    setMediaTab(tab);
    if (tab === "video" && audioRef.current && isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const toggleAudio = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
      }
    }
  };

  const handleOpenEnvelope = (e) => {
    if (e) e.stopPropagation();
    if (isOpeningEnvelope) return;
    setIsOpeningEnvelope(true);

    try {
      confetti({
        particleCount: 50,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#ec4899', '#f43f5e', '#fbbf24', '#ffffff']
      });
    } catch (err) {
      console.warn("Confetti error:", err);
    }

    if (audioRef.current) {
      audioRef.current.play().then(() => setIsPlaying(true)).catch((e) => {
        console.warn("Autoplay blocked, recipient can tap music badge:", e);
      });
    }

    if (actualGiftId && actualGiftId !== "demo-gift" && actualGiftId !== "draft" && !giftData?.firstOpenedAt) {
      try {
        updateDoc(doc(db, "gifts", actualGiftId), {
          firstOpenedAt: serverTimestamp(),
          lastOpened: serverTimestamp()
        }).catch(() => {});
      } catch (e) {}
    }

    setTimeout(() => {
      setStage(-1);
      setIsOpeningEnvelope(false);
    }, 600);
  };

  const handleStartExperience = handleOpenEnvelope;

  // Reaction Booth State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [audioChunks, setAudioChunks] = useState([]);
  const [reactionText, setReactionText] = useState("");
  const [isSubmittingReaction, setIsSubmittingReaction] = useState(false);
  const [reactionSent, setReactionSent] = useState(false);

  
  // --- REACTION BOOTH LOGIC ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      setMediaRecorder(recorder);
      setAudioChunks([]);
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) setAudioChunks((prev) => [...prev, e.data]);
      };
      
      recorder.start();
      setIsRecording(true);
      
      // Stop automatically after 60s
      setTimeout(() => {
        if (recorder.state === "recording") stopRecording();
      }, 60000);
    } catch (err) {
      alert("Microphone access denied. Please allow microphone access to record a voice note.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      setIsRecording(false);
      mediaRecorder.stream.getTracks().forEach(track => track.stop());
    }
  };

  const submitReaction = async (type, blob = null) => {
    setIsSubmittingReaction(true);
    try {
      let finalContent = reactionText;
      
      if (type === 'voice' && blob) {
        const reader = new FileReader();
        finalContent = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
      
      // Update Firestore directly on the gift document
      const targetGiftId = actualGiftId || giftId;
      const giftRef = doc(db, "gifts", targetGiftId);
      await updateDoc(giftRef, {
        response: {
          type,
          content: finalContent,
          createdAt: new Date().toISOString()
        }
      });
      
      // Trigger Email Notification API (safely isolated on backend)
      if (targetGiftId !== "demo-gift" && targetGiftId !== "draft") {
        try {
          await fetch('/api/notify-reaction', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              giftId: targetGiftId,
              reactionType: type
            })
          });
        } catch (e) {
          console.error("Failed to send email notification", e);
        }
      }
      
      setReactionSent(true);
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    } catch (err) {
      console.error("Reaction submission error:", err);
      alert("Failed to send reaction: " + (err.message || "Please try again."));
    } finally {
      setIsSubmittingReaction(false);
    }
  };

  
  useEffect(() => {
    let interval;
    if (isRecording) {
      interval = setInterval(() => setRecordingTime(p => p + 1), 1000);
    } else {
      setRecordingTime(0);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    const fetchGiftData = async () => {
      if (giftId === "draft") {
        try {
          const saved = localStorage.getItem("lovelink_draft");
          if (saved) {
            const draftData = JSON.parse(saved);
            setGiftData({
              skipTrivia: draftData.skipTrivia || false,
              tier: draftData.tier || "standard",
              theme: draftData.theme || "blush",
              occasion: draftData.occasion || "standard",
              recipientName: draftData.recipientName || "Cutie",
              creatorName: draftData.creatorName || "Me",
              songQuery: draftData.tier === "free" ? "" : (draftData.songQuery || "Daniel Caesar - Get You"),
              photoUrls: draftData.tier === "free" ? (draftData.photoUrls || []).slice(0, 1) : (draftData.photoUrls || []), 
              photoCaptions: draftData.tier === "free" ? (draftData.photoCaptions || []).slice(0, 1) : (draftData.photoCaptions || []),
              videoUrl: draftData.videoUrl || "",
              reasons: draftData.reasons || ["Your smile", "Your laugh", "Your kindness"],
              questions: [
                ...(draftData.q1?.question ? [{ question: draftData.q1.question, type: draftData.q1.type, options: [{text:draftData.q1.correct, isCorrect:true}, {text:draftData.q1.wrong1, isCorrect:false}, {text:draftData.q1.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : []),
                ...(draftData.q2?.question ? [{ question: draftData.q2.question, type: draftData.q2.type, options: [{text:draftData.q2.correct, isCorrect:true}, {text:draftData.q2.wrong1, isCorrect:false}, {text:draftData.q2.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : []),
                ...(draftData.q3?.question ? [{ question: draftData.q3.question, type: draftData.q3.type, options: [{text:draftData.q3.correct, isCorrect:true}, {text:draftData.q3.wrong1, isCorrect:false}, {text:draftData.q3.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : []),
                ...(draftData.q4?.question ? [{ question: draftData.q4.question, type: draftData.q4.type, options: [{text:draftData.q4.correct, isCorrect:true}, {text:draftData.q4.wrong1, isCorrect:false}, {text:draftData.q4.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : [])
              ],
              letter: draftData.letter || "I just wanted to make something special...",
              signOff: `Yours forever,\n${draftData.creatorName || "Me"}`,
              paid: true
            });
            return;
          }
        } catch (e) { console.error(e); }
      }

      try {
        let docSnap = null;
        let resolvedDocId = giftId;

        if (giftId !== "demo-gift" && giftId !== "draft") {
          // 1. Direct document ID lookup
          try {
            const docRef = doc(db, "gifts", giftId);
            const directSnap = await getDoc(docRef);
            if (directSnap.exists()) {
              docSnap = directSnap;
              resolvedDocId = directSnap.id;
            }
          } catch (e) {
            // Proceed to slug lookup
          }

          // 2. Friendly automatic slug lookup
          if (!docSnap || !docSnap.exists()) {
            try {
              const qSlug = query(collection(db, "gifts"), where("slug", "==", giftId), limit(1));
              const slugSnap = await getDocs(qSlug);
              if (!slugSnap.empty) {
                docSnap = slugSnap.docs[0];
                resolvedDocId = docSnap.id;
              }
            } catch (slugErr) {
              console.error("Error querying slug:", slugErr);
            }
          }
        }

        if (docSnap && docSnap.exists()) {
          setActualGiftId(resolvedDocId);
          const dbData = docSnap.data();
          
          let loadedPhotoUrls = dbData.photoUrls || (dbData.photoUrl ? [dbData.photoUrl] : []);
          let loadedPhotoCaptions = dbData.photoCaptions || [];
          
          if (dbData.hasSubPhotos) {
            try {
              const subSnap = await getDocs(query(collection(db, "gifts", resolvedDocId, "photos"), orderBy("order")));
              if (!subSnap.empty) {
                loadedPhotoUrls = [];
                loadedPhotoCaptions = [];
                subSnap.forEach(pDoc => {
                  const pData = pDoc.data();
                  loadedPhotoUrls.push(pData.url);
                  loadedPhotoCaptions.push(pData.caption || "");
                });
              }
            } catch (subErr) {
              console.error("Error reading subcollection photos:", subErr);
            }
          }

          let loadedWishes = [];
          try {
            const wishesRef = collection(db, "gifts", targetId, "wishes");
            const wishesSnap = await getDocs(query(wishesRef, orderBy("createdAt", "asc")));
            wishesSnap.forEach((wDoc) => loadedWishes.push({ id: wDoc.id, ...wDoc.data() }));
          } catch (wErr) {
            console.warn("Could not read wishes subcollection:", wErr);
          }

          setGiftData({
            skipTrivia: dbData.skipTrivia || false,
            tier: dbData.tier || "standard",
            theme: dbData.theme || "blush",
            occasion: dbData.occasion || "standard",
            giftMode: dbData.giftMode || "solo",
            birthdayAge: dbData.birthdayAge || "",
            anniversaryYears: dbData.anniversaryYears || "",
            wishes: loadedWishes,
            recipientName: dbData.recipientName || "Cutie",
            creatorName: dbData.creatorName || "Me",
            songQuery: dbData.tier === "free" ? "" : (dbData.songQuery || "Daniel Caesar - Get You"),
            photoUrls: dbData.tier === "free" ? loadedPhotoUrls.slice(0, 1) : loadedPhotoUrls,
            photoCaptions: dbData.tier === "free" ? loadedPhotoCaptions.slice(0, 1) : loadedPhotoCaptions,
            videoUrl: dbData.videoUrl || "",
            reasons: dbData.reasons || ["Your beautiful smile", "How you care for me", "Your incredible patience"],
            questions: [
              ...(dbData.q1?.question ? [{ question: dbData.q1.question, type: dbData.q1.type, options: [{text:dbData.q1.correct, isCorrect:true}, {text:dbData.q1.wrong1, isCorrect:false}, {text:dbData.q1.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : []),
              ...(dbData.q2?.question ? [{ question: dbData.q2.question, type: dbData.q2.type, options: [{text:dbData.q2.correct, isCorrect:true}, {text:dbData.q2.wrong1, isCorrect:false}, {text:dbData.q2.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : []),
              ...(dbData.q3?.question ? [{ question: dbData.q3.question, type: dbData.q3.type, options: [{text:dbData.q3.correct, isCorrect:true}, {text:dbData.q3.wrong1, isCorrect:false}, {text:dbData.q3.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : []),
              ...(dbData.q4?.question ? [{ question: dbData.q4.question, type: dbData.q4.type, options: [{text:dbData.q4.correct, isCorrect:true}, {text:dbData.q4.wrong1, isCorrect:false}, {text:dbData.q4.wrong2, isCorrect:false}].filter(o=>o.text).sort(()=>Math.random()-0.5) }] : [])
            ],
            letter: dbData.letter || "This is my letter to you...",
            signOff: `Yours forever,\n${dbData.creatorName || "Me"}`,
            paid: dbData.paid !== false,
            disabled: dbData.disabled === true,
            banned: dbData.banned === true,
            retentionMode: dbData.retentionMode || "forever",
            firstOpenedAt: dbData.firstOpenedAt || dbData.lastOpened || null,
            createdAt: dbData.createdAt || null,
          });
          return;
        }
      } catch (err) { console.error(err); }

      // Default Fallback
      setGiftData({
        theme: "blush", occasion: "standard", recipientName: "Yuri", creatorName: "Emmanuel", songQuery: "Beautiful - Bazzi", 
        photoUrls: ["https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=500&q=80", "https://images.unsplash.com/photo-1474552226712-ac0f0961a954?w=500&q=80"],
        reasons: ["Your radiant energy", "How safe I feel with you", "Your endless creativity"],
        paid: true,
        questions: [
          { question: "Where is our dream vacation? ✈️", options: [{ text: "Japan 🇯🇵", isCorrect: true }, { text: "Paris", isCorrect: false }, { text: "China", isCorrect: false }], reward: "Can't wait to travel the world with you." },
          { question: "How does my love connect with yours? 💧", options: [{ text: "Like a river into your ocean", isCorrect: true }, { text: "Like ice melting", isCorrect: false }, { text: "Like a pond", isCorrect: false }], reward: "Deeper than the ocean." }
        ],
        letter: "Hey there my love,\n\nI'm here as a messenger to tell you that God loves you sooo deeply that He is letting me love you too. ❤️",
        signOff: "Love forever,\nEmmanuel"
      });
    };

    fetchGiftData();
  }, [giftId]);

  // Handle TikTok Scroll Carousel Sequence
  const [isSpinningOut, setIsSpinningOut] = useState(false);
  
  useEffect(() => {
    const qLen = giftData?.questions ? giftData.questions.length : 0;
    if (stage === qLen + 1) {
      if (giftData?.occasion === "birthday") return; // Let recipient interactively flip through birthday memory cards at their own pace
      if (mediaTab === "video") return; // Do not auto-advance when watching video
      if (!giftData?.photoUrls || giftData.photoUrls.length === 0) {
        if (giftData?.videoUrl) {
          handleMediaTabChange("video");
          return;
        }
        setStage(prev => prev + 1);
        return;
      }
      let currentPhoto = 0;
      let activeTimer;
      const runSequence = () => {
        if (currentPhoto < giftData.photoUrls.length - 1) {
          currentPhoto++;
          setActivePhoto(currentPhoto);
          activeTimer = setTimeout(runSequence, 3000);
        } else {
          // If video exists, transition gracefully to the video memory!
          if (giftData?.videoUrl) {
            handleMediaTabChange("video");
            return;
          }
          activeTimer = setTimeout(() => {
            setIsSpinningOut(true);
            setTimeout(() => {
              setIsSpinningOut(false);
              setStage(prev => prev + 1);
            }, 1500);
          }, 3000);
        }
      };
      activeTimer = setTimeout(runSequence, 3000);
      return () => clearTimeout(activeTimer);
    }
  }, [stage, giftData?.photoUrls?.length, mediaTab, giftData?.videoUrl]);

  // Synchronize poppedReasons with actual reasons count
  useEffect(() => {
    if (giftData?.reasons?.length) {
      setPoppedReasons(new Array(giftData.reasons.length).fill(false));
    }
  }, [giftData?.reasons?.length]);

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (stage === 'tc_1') {
      let t = 0;
      const interval = setInterval(() => {
        t++;
        setTick(t);
        if (t === 2) {
          clearInterval(interval);
          setTimeout(() => setStage('tc_2'), 1000);
        }
      }, 800);
      return () => clearInterval(interval);
    } else if (stage === 'tc_2') {
      const timer = setTimeout(() => setStage('tc_3'), 4000);
      return () => clearTimeout(timer);
    } else if (stage === 'tc_3') {
      let t = 0;
      setTick(0);
      const interval = setInterval(() => {
        t++;
        setTick(t);
        if (t === 2) {
          clearInterval(interval);
          setTimeout(() => setStage((giftData?.questions ? giftData.questions.length : 0) + 1), 1000);
        }
      }, 800);
      return () => clearInterval(interval);
    }
  }, [stage, giftData]);

  if (!giftData) return <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex items-center justify-center"><Heart className="w-10 h-10 text-pink-500 animate-pulse" /></div>;

  if (giftData.disabled || giftData.banned) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white selection:bg-red-500/30">
        <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mb-6 text-red-400 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold mb-3">Content Unavailable</h1>
        <p className="text-slate-400 max-w-md text-sm leading-relaxed mb-8">
          This LoveLink has been deactivated or is currently pending safety review under our Acceptable Use Policy.
        </p>
        <a href="/" className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-white text-xs font-semibold tracking-wider uppercase transition-colors">
          Return to LoveLink
        </a>
      </div>
    );
  }

  if (giftData.paid === false) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0a0a0a] flex items-center justify-center text-slate-900 dark:text-white px-6 text-center">
        <div className="max-w-md bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-6 md:p-10 rounded-3xl">
          <Lock className="w-12 h-12 text-pink-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">This gift is locked.</h1>
          <p className="text-slate-500 dark:text-gray-400">The creator has not completed payment for this digital letter yet.</p>
        </div>
      </div>
    );
  }

  // Check Ephemeral / Retention Expiration
  const isExpired = (() => {
    if (!giftData || !giftData.retentionMode || giftData.retentionMode === "forever") return false;
    const startMs = giftData.firstOpenedAt?.toMillis?.() 
      || (typeof giftData.firstOpenedAt === "number" ? giftData.firstOpenedAt : null)
      || giftData.createdAt?.toMillis?.();
    if (!startMs) return false;

    const limitMs = giftData.retentionMode === "burn"
      ? 24 * 60 * 60 * 1000 // 24 hours
      : 7 * 24 * 60 * 60 * 1000; // 7 days

    return Date.now() > (startMs + limitMs);
  })();

  if (isExpired) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white selection:bg-pink-500/30">
        <div className="w-16 h-16 rounded-2xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center mb-6 text-pink-400 shadow-[0_0_30px_rgba(236,72,153,0.3)]">
          <Lock className="w-8 h-8" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-serif italic font-bold mb-3">This LoveLink Has Expired</h1>
        <p className="text-slate-400 max-w-md text-sm leading-relaxed mb-8">
          As requested by <span className="font-semibold text-pink-300">{giftData.creatorName}</span>, this intimate digital gift was protected with ephemeral privacy mode and has self-destructed.
        </p>
        <a href="/" className="px-6 py-2.5 rounded-full bg-white text-slate-900 hover:bg-slate-200 text-xs font-bold tracking-wider uppercase transition-all shadow-lg shadow-pink-500/20">
          Create Your Own LoveLink
        </a>
      </div>
    );
  }

  const styles = getThemeStyles(giftData.theme);

  const startPress = () => {
    pressInterval.current = setInterval(() => {
      setPressProgress((prev) => {
        if (prev >= 100) {
          clearInterval(pressInterval.current);
          triggerUnlock();
          return 100;
        }
        return prev + 2;
      });
    }, 20);
  };
  const stopPress = () => {
    clearInterval(pressInterval.current);
    if (pressProgress < 100) setPressProgress(0);
  };

  const triggerUnlock = () => {
    confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 }, colors: styles.particles });
    const nextStage = giftData?.skipTrivia ? (giftData?.questions ? giftData.questions.length : 0) + 1 : 1;
    setTimeout(() => setStage(nextStage), 800);
  };



  const handleAnswer = async (isCorrect, text) => {
    const targetId = actualGiftId || giftId;
    if (targetId !== "demo-gift" && targetId !== "draft" && giftData.paid !== false) {
      try {
        const docRef = doc(db, "gifts", targetId);
        await updateDoc(docRef, {
          [`partnerAnswerQ${stage}`]: text,
          lastOpened: serverTimestamp()
        });
      } catch(e) {
        console.error("Could not save answer tracking", e);
      }
    }

    if (isCorrect) {
      setActiveModal("reward");
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 }, colors: styles.particles });
    } else {
      setActiveModal("wrong");
      setTimeout(() => setActiveModal(null), 1500);
    }
  };

  const nextStage = () => {
    setActiveModal(null);
    setStage(prev => prev + 1);
  };

  const popReason = (index) => {
    setPoppedReasons(prev => {
      const next = [...prev];
      next[index] = true;
      return next;
    });
    confetti({ particleCount: 30, spread: 50, origin: { y: 0.5 }, colors: styles.particles });
  };

  // 🎂 100% ISOLATED BIRTHDAY EXPERIENCE (Decoupled from romantic/couples trivia)
  if (giftData?.occasion === "birthday") {
    const birthdaySongUrl = (giftData?.songQuery && (giftData.songQuery.startsWith("/") || giftData.songQuery.startsWith("http"))) 
      ? giftData.songQuery 
      : "/audio/happy-birthday.mp3";

    return (
      <div className={`min-h-screen ${styles.bg} ${styles.text} ${styles.font} flex flex-col items-center justify-start py-8 px-4 relative overflow-y-auto overflow-x-hidden scroll-smooth transition-colors duration-1000`}>
        {/* Isolated Birthday Audio (Paid standard / VIP tiers only) */}
        {giftData?.tier !== "free" && !giftData?.songQuery?.includes("youtube") && (
          <audio 
            ref={audioRef} 
            loop 
            playsInline
            src={birthdaySongUrl} 
          />
        )}
        {giftData?.tier !== "free" && extractSafeYouTubeId(giftData?.songQuery) && (
          <iframe 
            className="absolute pointer-events-none opacity-0 -z-50"
            style={{ width: "1px", height: "1px", left: "-9999px", top: "-9999px" }}
            src={`https://www.youtube.com/embed/${extractSafeYouTubeId(giftData.songQuery)}?autoplay=1&playsinline=1&enablejsapi=1&loop=1&playlist=${extractSafeYouTubeId(giftData.songQuery)}`}
            allow="autoplay; encrypted-media" 
          />
        )}

        {/* Floating Top Birthday Music Bar (Paid standard / VIP tiers only) */}
        {giftData?.tier !== "free" && (
          <motion.div 
            initial={{ y: -50, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            onClick={toggleAudio}
            className={`fixed top-4 left-1/2 -translate-x-1/2 ${styles.glass} ${styles.border} px-4 py-2 rounded-full border flex items-center gap-2 z-50 cursor-pointer hover:scale-105 active:scale-95 transition-transform backdrop-blur-xl shadow-lg`}
          >
            <Music className={`w-3.5 h-3.5 text-amber-400 ${isPlaying ? "animate-pulse" : "opacity-60"}`} />
            <span className="text-xs font-medium tracking-wide">
              {isPlaying ? "Playing: " : "Tap to Play: "}
              {PRESET_SONGS.find(s => s.url === giftData.songQuery)?.title || (giftData.songQuery?.startsWith("http") ? "Birthday Special 🎵" : "Happy Birthday 🎂")}
            </span>
          </motion.div>
        )}

        {/* Isolated Birthday Experience Engine */}
        <BirthdayExperience
          giftData={giftData}
          actualGiftId={actualGiftId || giftId}
          onStartAudio={() => {
            if (giftData?.tier !== "free" && audioRef.current) {
              audioRef.current.play().then(() => setIsPlaying(true)).catch(console.warn);
            }
          }}
          styles={styles}
        />

        {/* Free Tier Floating Watermark Badge */}
        {giftData?.tier === "free" && (
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-semibold hover:bg-black/95 hover:scale-105 transition-all shadow-xl flex items-center gap-2"
          >
            <span>Made with <strong className="text-pink-400">LoveLink</strong></span>
            <span className="text-white/40">•</span>
            <span className="text-pink-300">Create yours free 💖</span>
          </a>
        )}

        {/* Safety & Report Footer */}
        <div className="mt-8 mb-4 z-20">
          <button 
            type="button" 
            onClick={() => setShowReportModal(true)} 
            className="text-[11px] text-slate-400 hover:text-rose-400 underline transition-colors"
          >
            Report Inappropriate Content
          </button>
        </div>

        {/* REPORT ABUSE MODAL */}
        <AnimatePresence>
          {showReportModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-2xl relative"
              >
                <button
                  type="button"
                  onClick={() => { setShowReportModal(false); setReportSubmitted(false); }}
                  className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>

                {reportSubmitted ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-14 h-14 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                      <Check className="w-7 h-7" />
                    </div>
                    <h3 className="text-xl font-bold">Report Received</h3>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                      Thank you for letting us know. Our Trust & Safety team takes abuse seriously and will review this LoveLink immediately.
                    </p>
                    <button
                      type="button"
                      onClick={() => { setShowReportModal(false); setReportSubmitted(false); }}
                      className="mt-4 px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-full text-xs font-semibold"
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReportSubmit} className="space-y-4">
                    <div className="flex items-center gap-2 text-red-400">
                      <ShieldAlert className="w-5 h-5" />
                      <h3 className="text-lg font-bold">Report this LoveLink</h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      LoveLink prohibits harassment, cyberbullying, doxxing, non-consensual media, and fraudulent use.
                    </p>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                        Reason for Report
                      </label>
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-red-500"
                      >
                        <option value="Harassment or Bullying">Harassment or Bullying</option>
                        <option value="Non-consensual Intimate Imagery">Non-consensual Intimate Imagery</option>
                        <option value="Doxxing or Privacy Violation">Doxxing or Privacy Violation</option>
                        <option value="Hate Speech or Violence">Hate Speech or Violence</option>
                        <option value="Scam or Fraud">Scam or Fraud</option>
                        <option value="Other Policy Violation">Other Policy Violation</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                        Additional Details (Optional)
                      </label>
                      <textarea
                        rows={3}
                        value={reportDetails}
                        onChange={(e) => setReportDetails(e.target.value)}
                        placeholder="Please provide any context that will help us investigate..."
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 resize-none"
                      />
                    </div>

                    <div className="pt-2 flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setShowReportModal(false)}
                        className="px-4 py-2 rounded-full text-xs font-semibold text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingReport}
                        className="px-5 py-2 rounded-full text-xs font-semibold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50 transition-colors"
                      >
                        {isSubmittingReport ? "Submitting..." : "Submit Report"}
                      </button>
                    </div>
                  </form>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // 🌹 100% ISOLATED ANNIVERSARY EXPERIENCE (Decoupled from romantic/couples trivia)
  if (giftData?.occasion === "anniversary") {
    const anniversarySongUrl =
      giftData?.songQuery &&
      (giftData.songQuery.startsWith("/") || giftData.songQuery.startsWith("http"))
        ? giftData.songQuery
        : "/audio/a-thousand-years.mp3";

    return (
      <div
        className={`min-h-screen bg-gradient-to-br from-slate-950 via-purple-950 to-black ${styles.text} ${styles.font} flex flex-col items-center justify-start py-0 px-0 relative overflow-y-auto overflow-x-hidden transition-colors duration-1000`}
      >
        {/* Isolated Anniversary Audio (Paid standard / VIP tiers only) */}
        {giftData?.tier !== "free" && !giftData?.songQuery?.includes("youtube") && (
          <audio ref={audioRef} loop playsInline src={anniversarySongUrl} />
        )}
        {giftData?.tier !== "free" && extractSafeYouTubeId(giftData?.songQuery) && (
          <iframe
            className="absolute pointer-events-none opacity-0 -z-50"
            style={{ width: "1px", height: "1px", left: "-9999px", top: "-9999px" }}
            src={`https://www.youtube.com/embed/${extractSafeYouTubeId(giftData.songQuery)}?autoplay=1&playsinline=1&enablejsapi=1&loop=1&playlist=${extractSafeYouTubeId(giftData.songQuery)}`}
            allow="autoplay; encrypted-media"
          />
        )}

        {/* Floating Music Bar (Standard/VIP only) */}
        {giftData?.tier !== "free" && (
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            onClick={toggleAudio}
            className="fixed top-4 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-xl border border-purple-500/30 px-4 py-2 rounded-full flex items-center gap-2 z-50 cursor-pointer hover:scale-105 active:scale-95 transition-transform shadow-lg"
          >
            <Music className={`w-3.5 h-3.5 text-pink-400 ${isPlaying ? "animate-pulse" : "opacity-60"}`} />
            <span className="text-xs font-medium text-white tracking-wide">
              {isPlaying ? "Playing: " : "Tap to Play: "}
              {PRESET_SONGS.find((s) => s.url === giftData.songQuery)?.title ||
                (giftData.songQuery?.startsWith("http") ? "Our Special Song 🎵" : "A Thousand Years 🎵")}
            </span>
          </motion.div>
        )}

        {/* 🌹 Isolated Anniversary Experience Engine */}
        <AnniversaryExperience
          giftData={giftData}
          actualGiftId={actualGiftId || giftId}
          onStartAudio={() => {
            if (giftData?.tier !== "free" && audioRef.current) {
              audioRef.current.play().then(() => setIsPlaying(true)).catch(console.warn);
            }
          }}
          styles={styles}
        />

        {/* Free Tier Floating Watermark Badge */}
        {giftData?.tier === "free" && (
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-semibold hover:bg-black/95 hover:scale-105 transition-all shadow-xl flex items-center gap-2"
          >
            <span>Made with <strong className="text-pink-400">LoveLink</strong></span>
            <span className="text-white/40">•</span>
            <span className="text-pink-300">Create yours free 💖</span>
          </a>
        )}

        {/* Safety & Report Footer */}
        <div className="mt-8 mb-4 z-20">
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="text-[11px] text-slate-400 hover:text-rose-400 underline transition-colors"
          >
            Report Inappropriate Content
          </button>
        </div>

        {/* REPORT ABUSE MODAL */}
        <AnimatePresence>
          {showReportModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-2xl relative"
              >
                <button
                  type="button"
                  onClick={() => { setShowReportModal(false); setReportSubmitted(false); }}
                  className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                {reportSubmitted ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-14 h-14 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                      <Check className="w-7 h-7" />
                    </div>
                    <h3 className="text-xl font-bold">Report Received</h3>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                      Thank you. Our Trust & Safety team will review this LoveLink immediately.
                    </p>
                    <button
                      type="button"
                      onClick={() => { setShowReportModal(false); setReportSubmitted(false); }}
                      className="mt-4 px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-full text-xs font-semibold"
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReportSubmit} className="space-y-4">
                    <div className="flex items-center gap-2 text-red-400">
                      <ShieldAlert className="w-5 h-5" />
                      <h3 className="text-lg font-bold">Report this LoveLink</h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      LoveLink prohibits harassment, cyberbullying, doxxing, non-consensual media, and fraudulent use.
                    </p>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                        Reason for Report
                      </label>
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-red-500"
                      >
                        <option value="Harassment or Bullying">Harassment or Bullying</option>
                        <option value="Non-consensual Content">Non-consensual Content</option>
                        <option value="Fraud or Scam">Fraud or Scam</option>
                        <option value="Hate Speech">Hate Speech</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <textarea
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Additional details (optional)..."
                      rows={3}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder:text-slate-500 resize-none focus:outline-none focus:border-red-500"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowReportModal(false)}
                        className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingReport}
                        className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-all disabled:opacity-50"
                      >
                        {isSubmittingReport ? "Submitting..." : "Submit Report"}
                      </button>
                    </div>
                  </form>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // 🎆 100% ISOLATED NEW YEAR 2027 EXPERIENCE (Decoupled from all other occasions)
  if (giftData?.occasion === "new-year") {
    const newYearSongUrl =
      giftData?.songQuery &&
      (giftData.songQuery.startsWith("/") || giftData.songQuery.startsWith("http"))
        ? giftData.songQuery
        : "/audio/celebration.mp3";

    return (
      <div
        className={`min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-black ${styles.text} ${styles.font} flex flex-col items-center justify-start py-0 px-0 relative overflow-y-auto overflow-x-hidden transition-colors duration-1000`}
      >
        {/* Isolated New Year Audio (Paid standard / VIP tiers only) */}
        {giftData?.tier !== "free" && !giftData?.songQuery?.includes("youtube") && (
          <audio ref={audioRef} loop playsInline src={newYearSongUrl} />
        )}
        {giftData?.tier !== "free" && extractSafeYouTubeId(giftData?.songQuery) && (
          <iframe
            className="absolute pointer-events-none opacity-0 -z-50"
            style={{ width: "1px", height: "1px", left: "-9999px", top: "-9999px" }}
            src={`https://www.youtube.com/embed/${extractSafeYouTubeId(giftData.songQuery)}?autoplay=1&playsinline=1&enablejsapi=1&loop=1&playlist=${extractSafeYouTubeId(giftData.songQuery)}`}
            allow="autoplay; encrypted-media"
          />
        )}

        {/* Floating Music Bar (Standard/VIP only) */}
        {giftData?.tier !== "free" && (
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            onClick={toggleAudio}
            className="fixed top-4 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-xl border border-amber-400/30 px-4 py-2 rounded-full flex items-center gap-2 z-50 cursor-pointer hover:scale-105 active:scale-95 transition-transform shadow-lg"
          >
            <Music className={`w-3.5 h-3.5 text-amber-400 ${isPlaying ? "animate-pulse" : "opacity-60"}`} />
            <span className="text-xs font-medium text-white tracking-wide">
              {isPlaying ? "Playing: " : "Tap to Play: "}
              {PRESET_SONGS.find((s) => s.url === giftData.songQuery)?.title ||
                (giftData.songQuery?.startsWith("http") ? "2027 Celebration 🎵" : "New Year Celebration 🎆")}
            </span>
          </motion.div>
        )}

        {/* 🎆 Isolated New Year 2027 Experience Engine */}
        <NewYearExperience
          giftData={giftData}
          actualGiftId={actualGiftId || giftId}
          onStartAudio={() => {
            if (giftData?.tier !== "free" && audioRef.current) {
              audioRef.current.play().then(() => setIsPlaying(true)).catch(console.warn);
            }
          }}
        />

        {/* Free Tier Floating Watermark Badge */}
        {giftData?.tier === "free" && (
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-semibold hover:bg-black/95 hover:scale-105 transition-all shadow-xl flex items-center gap-2"
          >
            <span>Made with <strong className="text-pink-400">LoveLink</strong></span>
            <span className="text-white/40">•</span>
            <span className="text-pink-300">Create yours free 💖</span>
          </a>
        )}
      </div>
    );
  }

  // 💌 100% ISOLATED FREE TIER FLAT CARD (All other occasions — No 3D, No Trivia, No Music, No Reaction Booth)
  if (giftData?.tier === "free") {
    const heroPhoto = giftData?.photoUrls?.[0] || null;
    return (
      <div className={`min-h-screen ${styles.bg} ${styles.text} ${styles.font} flex flex-col items-center justify-center py-12 px-4 relative overflow-x-hidden`}>
        <div className={`w-full max-w-md mx-auto rounded-3xl border ${styles.border} ${styles.glass} p-7 sm:p-9 text-center space-y-6 shadow-2xl`}>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/25 text-pink-400 text-xs font-semibold uppercase tracking-wider">
            <Heart className="w-3.5 h-3.5 fill-pink-500/40" />
            <span>A LoveLink Keepsake</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-serif italic font-bold">
            For {giftData?.recipientName || "You"}
          </h1>

          {heroPhoto && (
            <div className="mx-auto w-64 h-64 rounded-2xl overflow-hidden border border-white/15 shadow-lg">
              <img src={heroPhoto} alt="Keepsake memory" className="w-full h-full object-cover" />
            </div>
          )}

          {giftData?.letter && (
            <p className="text-sm sm:text-base opacity-85 italic leading-relaxed whitespace-pre-line font-serif text-left">
              {giftData.letter}
            </p>
          )}

          <p className={`text-sm font-serif italic ${styles.accentText} text-right pt-3 border-t ${styles.border}`}>
            {giftData?.signOff || `— ${giftData?.creatorName || "Me"}`}
          </p>
        </div>

        {/* Free Tier Floating Watermark Badge */}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-semibold hover:bg-black/95 hover:scale-105 transition-all shadow-xl flex items-center gap-2"
        >
          <span>Made with <strong className="text-pink-400">LoveLink</strong></span>
          <span className="text-white/40">•</span>
          <span className="text-pink-300">Create yours free 💖</span>
        </a>

        {/* Safety & Report Footer */}
        <div className="mt-8 mb-12 z-20">
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="text-[11px] text-slate-400 hover:text-rose-400 underline transition-colors"
          >
            Report Inappropriate Content
          </button>
        </div>
      </div>
    );
  }

  const totalMainStages = (giftData?.questions ? giftData.questions.length : 0) + (giftData?.occasion === "proposal" ? 5 : 4) + 2;
  const currentStageIndex = typeof stage === "number" ? Math.max(0, stage + 2) : 2;
  const stageProgressPct = Math.min(100, Math.round((currentStageIndex / Math.max(1, totalMainStages)) * 100));

  return (
    <div className={`min-h-screen ${styles.bg} ${styles.text} ${styles.font} flex flex-col items-center justify-start md:justify-center py-10 px-4 sm:px-6 relative overflow-y-auto overflow-x-hidden transition-colors duration-1000 scroll-smooth`}>
      {/* Seamless 2px Top Progress Hairline */}
      <div className="fixed top-0 left-0 right-0 h-0.5 bg-black/5 dark:bg-white/10 z-50 pointer-events-none">
        <motion.div
          className={`h-full bg-gradient-to-r ${styles.accentGradient}`}
          initial={{ width: 0 }}
          animate={{ width: `${stageProgressPct}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      {/* Background Audio (Paid standard / VIP tiers only, and only when YouTube is not selected) */}
      {giftData?.tier !== "free" && !giftData?.songQuery?.includes("youtube") && (
        <audio 
          ref={audioRef} 
          loop 
          playsInline
          src={(giftData?.songQuery && (giftData.songQuery.startsWith("/") || giftData.songQuery.startsWith("http"))) ? giftData.songQuery : "/audio/romantic.mp3"} 
        />
      )}

      {/* YouTube Background Player (Paid standard / VIP tiers only) */}
      {giftData?.tier !== "free" && extractSafeYouTubeId(giftData?.songQuery) && stage >= -1 && (
        <iframe 
          className="absolute pointer-events-none opacity-0 -z-50"
          style={{ width: "1px", height: "1px", left: "-9999px", top: "-9999px" }}
          src={`https://www.youtube.com/embed/${extractSafeYouTubeId(giftData.songQuery)}?autoplay=1&playsinline=1&enablejsapi=1&loop=1&playlist=${extractSafeYouTubeId(giftData.songQuery)}`}
          allow="autoplay; encrypted-media" 
        />
      )}

      {giftData?.tier !== "free" && ((giftData?.occasion === "family" ? (typeof stage === "number" && stage >= (giftData?.questions ? giftData.questions.length : 0) + 1) : (typeof stage === "number" && stage >= -1))) && (
        <motion.div 
          initial={{y:-50, opacity:0}} 
          animate={{y:0, opacity:1}} 
          onClick={toggleAudio}
          className={`absolute top-6 left-1/2 -translate-x-1/2 ${styles.glass} ${styles.border} px-4 py-2 rounded-full border flex items-center gap-2 z-50 cursor-pointer hover:scale-105 active:scale-95 transition-transform`}
        >
          <Music className={`w-3 h-3 ${styles.accentText} ${isPlaying ? "animate-pulse" : "opacity-60"}`} />
          <span className="text-xs font-medium tracking-wide">
            {isPlaying ? "Playing: " : "Tap to Play: "}
            {PRESET_SONGS.find(s => s.url === giftData.songQuery)?.title || (giftData.songQuery?.startsWith("http") ? "Our Special Song 🎵" : (giftData.songQuery || "Romantic Piano 🎵"))}
          </span>
        </motion.div>
      )}

      {stage >= 1 && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{duration:2}} className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className={`absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-gradient-to-br ${styles.accentGradient} opacity-[0.05] blur-[100px]`} />
          <div className={`absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-gradient-to-tl ${styles.accentGradient} opacity-[0.05] blur-[100px]`} />
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        
        {stage === -2 && (
          giftData.occasion === "anniversary" ? (
            <CrystalFlower
              key="crystal-flower"
              giftData={giftData}
              onOpen={handleOpenEnvelope}
              onStartAudio={() => {
                if (audioRef.current) {
                  audioRef.current.play().then(() => setIsPlaying(true)).catch(console.warn);
                }
              }}
              styles={styles}
            />
          ) : (
          <motion.div
            key="envelope-card"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={
              isOpeningEnvelope
                ? { opacity: 0, scale: 1.08, filter: "blur(12px)", transition: { duration: 0.55 } }
                : { opacity: 1, scale: 1, y: [0, -6, 0], filter: "blur(0px)" }
            }
            exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}
            transition={{
              opacity: { duration: 0.8 },
              scale: { duration: 0.8 },
              y: { duration: 4.5, repeat: Infinity, ease: "easeInOut" }
            }}
            className="z-10 w-full max-w-sm sm:max-w-md mx-auto cursor-pointer select-none px-2"
            onClick={handleOpenEnvelope}
          >
            {/* Ambient Back Glow */}
            <div className={`absolute -inset-1.5 rounded-[2.5rem] bg-gradient-to-r ${styles.accentGradient} opacity-30 blur-2xl pointer-events-none`} />

            {/* Envelope Card Shell */}
            <div className={`relative rounded-[2rem] border ${styles.border} ${styles.glass} p-6 sm:p-8 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col items-center text-center backdrop-blur-2xl transition-all`}>
              
              {/* Envelope Flap Triangular Fold (Authentic envelope visual crease) */}
              <div className="absolute top-0 left-0 right-0 h-28 pointer-events-none overflow-hidden">
                <div className={`w-full h-full border-b ${styles.border} bg-white/5 dark:bg-white/[0.03] [clip-path:polygon(0_0,100%_0,50%_100%)] shadow-sm`} />
              </div>

              {/* Envelope Header: Stamp & Delivery Badge */}
              <div className="w-full flex items-center justify-between mb-5 relative z-10">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-500 dark:text-pink-400 text-[10px] tracking-wider uppercase font-semibold">
                  <Mail className="w-3 h-3" />
                  <span>Confidential</span>
                </div>

                {/* Postage Stamp */}
                <div className="border-2 border-dashed border-pink-400/50 dark:border-pink-400/40 px-2.5 py-1 rounded-sm bg-pink-500/10 rotate-3 shadow-inner flex flex-col items-center">
                  <div className="flex items-center gap-1 text-[8px] font-mono font-bold tracking-widest text-pink-500 dark:text-pink-300">
                    <span>LOVE</span>
                    <Heart className="w-2.5 h-2.5 fill-pink-500 text-pink-500" />
                    <span>POST</span>
                  </div>
                  <span className="text-[6.5px] font-mono tracking-widest opacity-60">FIRST CLASS</span>
                </div>
              </div>

              {/* Address / Recipient Presentation */}
              <div className="space-y-1.5 mb-6 relative z-10 mt-2">
                <p className="text-[11px] tracking-[0.25em] uppercase opacity-50 font-sans font-medium">
                  Delivered Exclusively To
                </p>
                <h1 className={`text-3xl sm:text-4xl md:text-5xl ${styles.font} italic font-light tracking-wide text-transparent bg-clip-text bg-gradient-to-r ${styles.accentGradient} drop-shadow-sm py-1`}>
                  {giftData.recipientName}
                </h1>
                <p className="text-xs sm:text-sm opacity-75 font-sans flex items-center justify-center gap-1.5 pt-0.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>From</span>
                  <span className="font-semibold text-rose-500 dark:text-rose-300">{giftData.creatorName}</span>
                </p>
              </div>

              {/* Occasion / Note Cue */}
              <p className="text-xs opacity-50 italic font-serif max-w-xs mb-7 relative z-10">
                {giftData.occasion === 'family' 
                  ? "A private digital time capsule waiting to be opened." 
                  : giftData.occasion === 'birthday' 
                  ? "A secret celebration package crafted specially for you."
                  : "A private digital love letter sealed with sweet memories."}
              </p>

              {/* Center Wax Seal (Interactive focal point) */}
              <div className="relative flex flex-col items-center z-10 pt-1">
                {/* Pulsing Ripple Aura */}
                <motion.div 
                  animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0.1, 0.5] }} 
                  transition={{ repeat: Infinity, duration: 2.2, ease: "easeInOut" }}
                  className="absolute -inset-3 rounded-full bg-rose-500/30 blur-md pointer-events-none" 
                />

                {/* 3D Wax Seal Stamp */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.93 }}
                  animate={isOpeningEnvelope ? { scale: [1, 1.35, 0], rotate: [0, 15, 30], opacity: 0 } : {}}
                  transition={{ duration: 0.4 }}
                  className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-gradient-to-br from-rose-500 via-red-600 to-rose-800 shadow-[0_12px_30px_rgba(225,29,72,0.5),inset_0_2px_4px_rgba(255,255,255,0.45),inset_0_-3px_5px_rgba(0,0,0,0.55)] border-4 border-rose-300/40 flex items-center justify-center cursor-pointer transition-transform group"
                  aria-label="Break Seal to Open"
                >
                  {/* Embossed Internal Ring */}
                  <div className="w-14 h-14 rounded-full border border-dashed border-rose-200/40 flex items-center justify-center">
                    <Heart className="w-7 h-7 text-rose-100 fill-rose-100/30 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] group-hover:scale-110 transition-transform" />
                  </div>
                </motion.button>

                {/* Action CTA Pill */}
                <div className="mt-4 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-rose-500/20 to-pink-500/20 border border-rose-500/30 text-rose-500 dark:text-rose-300 text-xs font-semibold tracking-wider uppercase shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isOpeningEnvelope ? "Opening..." : "Break Seal to Open"}</span>
                </div>

                {/* Sound Hint */}
                <p className="text-[11px] opacity-50 tracking-wider uppercase mt-2.5 flex items-center gap-1.5 font-sans">
                  <Volume2 className="w-3 h-3 text-pink-400" />
                  <span>Turn sound on for music 🎵</span>
                </p>
              </div>

            </div>
          </motion.div>
          )
        )}

        {stage === -1 && (
          <motion.div key="buildup" initial={{opacity:0, filter:"blur(10px)"}} animate={{opacity:1, filter:"blur(0px)"}} exit={{opacity:0, filter:"blur(10px)"}} transition={{duration:1.5}} className="fixed inset-0 z-20 flex flex-col items-center justify-center cursor-pointer select-none px-6 text-center" onClick={() => setStage(0)}>
            <div className="max-w-xl mx-auto">
              <h1 className={`text-3xl md:text-5xl ${styles.font} italic opacity-90 font-light leading-relaxed mb-6`}>
                {giftData.occasion === 'family' 
                  ? <>A tribute of appreciation &amp; gratitude, crafted by <span className={`${styles.accentText} font-semibold`}>{giftData.creatorName}</span>.</>
                  : <>{INTROS[(giftId?.length || 0) % INTROS.length]} <span className={`${styles.accentText} font-semibold`}>{giftData.creatorName}</span>.</>}
              </h1>
              <p className="text-lg opacity-80 mb-8 font-medium">
                {giftData.occasion === 'family'
                  ? "Celebrating your impact, kindness, and every milestone you've inspired."
                  : "But before you can open it, you must prove your identity."}
              </p>
              <p className={`text-sm opacity-40 tracking-widest uppercase animate-pulse ${styles.font}`}>Tap anywhere to continue</p>
            </div>
          </motion.div>
        )}

        {stage === 0 && giftData?.occasion !== 'family' && (
          <motion.div key="lock" initial={{opacity:0, scale:0.9}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:1.1}} transition={{duration:1}} className="text-center z-10 flex flex-col items-center">
            <div className={`w-24 h-24 rounded-full ${styles.glass} ${styles.border} border flex items-center justify-center mb-10 shadow-2xl relative`}>
              {pressProgress >= 100 ? <Unlock className={`w-10 h-10 ${styles.accentText}`} /> : <Lock className="w-10 h-10 opacity-50" />}
              <svg className="absolute inset-0 w-full h-full -rotate-90">
                <circle cx="48" cy="48" r="46" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
                <circle cx="48" cy="48" r="46" fill="none" stroke={styles.particles[0]} strokeWidth="4" strokeDasharray="289" strokeDashoffset={289 - (289 * pressProgress) / 100} className="transition-all duration-75" />
              </svg>
            </div>
            <motion.button onPointerDown={startPress} onPointerUp={stopPress} onPointerLeave={stopPress} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="bg-white text-black px-10 py-4 rounded-full font-bold shadow-[0_0_40px_rgba(255,255,255,0.2)] select-none touch-none">
              Press and Hold to Unlock
            </motion.button>
          </motion.div>
        )}

        

        {stage === 0 && giftData?.occasion === 'family' && (
          <motion.div key="tc_start" initial={{opacity:0, scale:0.9}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:1.1}} transition={{duration:1}} className="text-center z-10 flex flex-col items-center">
            <div className={`w-24 h-24 rounded-full ${styles.glass} ${styles.border} border flex items-center justify-center mb-10 shadow-2xl relative`}>
              <Clock className={`w-10 h-10 ${styles.accentText} animate-pulse`} />
            </div>
            <motion.button onClick={() => setStage('tc_1')} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="bg-white text-black px-10 py-4 rounded-full font-bold shadow-[0_0_40px_rgba(255,255,255,0.2)]">
              Open Appreciation Tribute 🏆
            </motion.button>
          </motion.div>
        )}

        {stage === 'tc_1' && (
          <motion.div key="tc_1" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="text-center z-10 flex flex-col items-center justify-center h-full">
            <motion.div 
              animate={{ rotate: tick * 30, scale: [1, 1.2, 1] }} 
              transition={{ type: "spring", stiffness: 300, damping: 10 }}
              className={`w-40 h-40 rounded-full ${styles.glass} border ${styles.border} flex items-center justify-center shadow-[0_0_100px_rgba(255,255,255,0.1)]`}
            >
              <Clock className={`w-20 h-20 ${styles.accentText}`} />
            </motion.div>
            <p className="mt-8 text-sm md:text-base tracking-widest uppercase opacity-60 font-medium">Rewinding the clock...</p>
          </motion.div>
        )}

        {stage === 'tc_2' && (
          <motion.div key="tc_2" initial={{opacity:0, filter:"blur(10px)"}} animate={{opacity:1, filter:"blur(0px)"}} exit={{opacity:0, filter:"blur(10px)"}} transition={{duration:2}} className="text-center z-10 max-w-xl px-6">
            <p className={`text-2xl md:text-3xl font-light leading-relaxed tracking-wide opacity-90 italic ${styles.font}`}>
              Time is the most precious gift we have. This is a journey back through the moments that built us... prepare to go back.
            </p>
          </motion.div>
        )}

        {stage === 'tc_3' && (
          <motion.div key="tc_3" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration: 1}} className="text-center z-10 flex flex-col items-center justify-center h-full">
            <motion.div 
              animate={{ rotate: tick * -45, scale: [1, 1.3, 1] }} 
              transition={{ type: "spring", stiffness: 300, damping: 10 }}
              className={`w-48 h-48 rounded-full border-4 ${styles.border} flex items-center justify-center shadow-[0_0_150px_rgba(255,255,255,0.2)]`}
            >
              <Hourglass className={`w-24 h-24 ${styles.accentText}`} />
            </motion.div>
            <p className="mt-8 text-sm md:text-base tracking-widest uppercase opacity-60 font-medium">Unlocking precious moments...</p>
          </motion.div>
        )}

        {/* TRIVIA STAGES */}
        {stage >= 1 && stage <= (giftData?.questions ? giftData.questions.length : 0) && !activeModal && (
          <motion.div key={`q-${stage}`} initial={{opacity:0, y:30}} animate={{opacity:1, y:0}} exit={{opacity:0, y:-30}} className={`w-full max-w-md ${styles.glass} p-8 rounded-[2rem] border ${styles.border} shadow-2xl relative z-10`}>
            <h2 className={`text-xs uppercase tracking-widest font-bold mb-4 ${styles.accentText}`}>Memory #{stage}</h2>
            <p className="text-2xl md:text-3xl font-semibold mb-10 leading-snug">{giftData.questions[stage-1].question}</p>
            <div className="space-y-4">
              {giftData.questions[stage-1].type === "open_ended" ? (
                <div className="flex flex-col gap-4">
                  <input 
                    type="text" 
                    value={openEndedText} 
                    onChange={e => setOpenEndedText(e.target.value)} 
                    placeholder="Type your answer here..." 
                    className={`w-full p-4 bg-white dark:bg-black/50 border border-slate-300 dark:border-white/20 rounded-2xl outline-none focus:border-white transition-colors text-slate-900 dark:text-white text-lg ${styles.border}`} 
                  />
                  <button 
                    onClick={() => {
                      if(openEndedText.trim()) {
                        handleAnswer(true, openEndedText);
                        setOpenEndedText("");
                      }
                    }} 
                    className={`w-full py-4 bg-gradient-to-r ${styles.accentGradient} rounded-2xl font-bold shadow-lg hover:scale-105 transition-transform text-slate-900 dark:text-white text-lg`}
                  >
                    Submit Answer
                  </button>
                </div>
              ) : (
                giftData.questions[stage-1].options.map((opt, i) => (
                  <button 
                    key={i} 
                    onClick={() => handleAnswer(opt.isCorrect, opt.text)} 
                    className={`w-full p-5 border rounded-2xl transition-all duration-200 text-left font-medium flex items-center justify-between group active:scale-[0.98] ${styles.option || 'border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-black/40 hover:border-pink-500 dark:hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-pink-500/20 hover:shadow-[0_0_25px_rgba(244,63,94,0.3)] text-slate-800 dark:text-white'}`}
                  >
                    <span className={`text-lg font-medium transition-colors ${styles.optionHoverText || 'group-hover:text-pink-600 dark:group-hover:text-pink-200'} group-hover:translate-x-1 transition-transform`}>
                      {opt.text}
                    </span>
                    <div className={`w-6 h-6 rounded-full border border-slate-300 dark:border-white/20 flex items-center justify-center transition-all ${styles.optionDot || 'group-hover:border-pink-500 group-hover:bg-pink-500'}`}>
                      <div className="w-2 h-2 rounded-full bg-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>
                ))
              )}
            </div>
              <button onClick={() => nextStage()} className="mt-8 text-sm text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors underline underline-offset-4 decoration-slate-300 dark:decoration-gray-600">
                Skip this question
              </button>
            </motion.div>
        )}

        {activeModal === "reward" && (
          <motion.div key="reward" initial={{scale:0.8, opacity:0}} animate={{scale:1, opacity:1}} exit={{opacity:0, scale:0.9}} className={`w-full max-w-md ${styles.glass} p-6 md:p-10 rounded-[2rem] border ${styles.border} text-center shadow-2xl z-20`}>
            <Heart className={`w-20 h-20 ${styles.heart} mx-auto mb-6 animate-bounce`} />
            <p className="text-xl opacity-90 mb-10 leading-relaxed font-medium">"{giftData.questions[stage-1].reward || CHEEKY_REWARDS[(stage + (giftId?.length || 0)) % CHEEKY_REWARDS.length]}"</p>
            <button onClick={nextStage} className={`w-full py-4 bg-gradient-to-r ${styles.accentGradient} rounded-2xl font-bold shadow-lg hover:scale-105 transition-transform text-slate-900 dark:text-white text-lg flex items-center justify-center gap-2`}>
              Next Step <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}
        {activeModal === "wrong" && (
          <motion.div key="wrong" initial={{x:-20, opacity:0}} animate={{x:[0, -10, 10, -10, 10, 0], opacity:1}} className="w-full max-w-md bg-red-950/80 backdrop-blur-2xl p-8 rounded-[2rem] border border-red-500/50 text-center shadow-2xl z-20">
            <h2 className="text-3xl font-extrabold text-red-400 mb-2">Not quite!</h2>
            <p className="text-red-200/80">Think a little harder...</p>
          </motion.div>
        )}

        {/* STAGE 3: MEMORY CAROUSEL / FLIP ALBUM */}
        {stage === (giftData?.questions ? giftData.questions.length : 0) + 1 && (
          giftData.occasion === "birthday" && (!giftData.videoUrl || mediaTab === "photos") ? (
            <FlipCardAlbum
              key="flip-album"
              photoUrls={giftData.photoUrls}
              photoCaptions={giftData.photoCaptions}
              wishes={giftData.wishes || []}
              onContinue={() => setStage(prev => prev + 1)}
              styles={styles}
            />
          ) : (
          <motion.div key="carousel" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="w-full max-w-2xl text-center z-10 flex flex-col items-center overflow-hidden">
            
            <AnimatePresence mode="wait">
              {!isSpinningOut ? (
                <motion.div key="normal-photos" exit={{ opacity: 0, scale: 0.5 }} className="w-full flex flex-col items-center">
                  <h1 className={`text-3xl md:text-5xl ${styles.font} italic opacity-90 font-light leading-relaxed mb-4`}>Memory Lane...</h1>
                  
                  {/* Media Switcher Tabs if both photos and video exist */}
                  {giftData.photoUrls && giftData.photoUrls.length > 0 && giftData.videoUrl && (
                    <div className="flex items-center gap-2 mb-6 z-20">
                      <button 
                        type="button" 
                        onClick={() => handleMediaTabChange("photos")} 
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${mediaTab === "photos" ? "bg-pink-500 text-white shadow-lg shadow-pink-500/40" : "bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-gray-300 hover:bg-slate-300 dark:hover:bg-white/20"}`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" /> Photos ({giftData.photoUrls.length})
                      </button>
                      <button 
                        type="button" 
                        onClick={() => handleMediaTabChange("video")} 
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${mediaTab === "video" ? "bg-pink-500 text-white shadow-lg shadow-pink-500/40" : "bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-gray-300 hover:bg-slate-300 dark:hover:bg-white/20"}`}
                      >
                        <Video className="w-3.5 h-3.5" /> Video Clip 🎬
                      </button>
                    </div>
                  )}

                  {/* SPECIAL VIDEO MEMORY */}
                  {mediaTab === "video" && giftData.videoUrl && (() => {
                    const videoInfo = parseVideoUrl(giftData.videoUrl);
                    if (!videoInfo) return null;
                    return (
                      <div className={`relative w-72 h-96 md:w-96 md:h-[30rem] rounded-[2rem] overflow-hidden border-4 ${styles.border} shadow-[0_0_80px_rgba(255,255,255,0.2)] mb-8 bg-black flex items-center justify-center`}>
                        {videoInfo.type === "youtube" ? (
                          <iframe 
                            src={videoInfo.embedUrl} 
                            className="w-full h-full border-0" 
                            allow="autoplay; encrypted-media; fullscreen; picture-in-picture" 
                            allowFullScreen 
                          />
                        ) : videoInfo.type === "vimeo" ? (
                          <iframe 
                            src={videoInfo.embedUrl} 
                            className="w-full h-full border-0" 
                            allow="autoplay; fullscreen" 
                            allowFullScreen 
                          />
                        ) : (
                          <video 
                            src={videoInfo.url} 
                            controls 
                            autoPlay 
                            playsInline 
                            className="w-full h-full object-cover" 
                          />
                        )}
                      </div>
                    );
                  })()}

                  {/* PHOTOS CAROUSEL */}
                  {mediaTab === "photos" && giftData.photoUrls && giftData.photoUrls.length > 0 && (
                    <div className={`relative w-72 h-96 md:w-96 md:h-[30rem] rounded-[2rem] overflow-hidden border-4 ${styles.border} shadow-[0_0_80px_rgba(255,255,255,0.1)] mb-10`}>
                      <AnimatePresence initial={false}>
                        <motion.div 
                          key={activePhoto}
                          initial={{ y: "100%", opacity: 0.5 }}
                          animate={{ y: "0%", opacity: 1 }}
                          exit={{ y: "-100%", opacity: 0.5 }}
                          transition={{ type: "spring", stiffness: 300, damping: 30 }}
                          className="absolute inset-0 w-full h-full bg-black"
                        >
                          <img src={giftData.photoUrls[activePhoto]} className="absolute inset-0 w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/20 pointer-events-none" />
                          
                          {giftData.photoCaptions && giftData.photoCaptions[activePhoto] && (
                            <motion.div 
                              initial={{ y: 20, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              transition={{ delay: 0.3, duration: 0.5 }}
                              className="absolute bottom-0 left-0 w-full p-8 text-center"
                            >
                              <p className="text-white text-lg md:text-2xl font-semibold tracking-wide drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] leading-snug">
                                "{giftData.photoCaptions[activePhoto]}"
                              </p>
                            </motion.div>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  )}
                  
                  <motion.button onClick={() => setStage(prev => prev + 1)} className={`px-8 py-4 bg-gradient-to-r ${styles.accentGradient} rounded-2xl font-bold shadow-lg hover:scale-105 transition-transform text-slate-900 dark:text-white text-lg flex items-center justify-center gap-2 opacity-70 hover:opacity-100`}>
                    {mediaTab === "video" ? "Continue" : "Skip"} <ArrowRight className="w-5 h-5" />
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div 
                  key="crazy-spin"
                  initial={{ opacity: 0, scale: 0.5, rotateX: 0 }}
                  animate={{ opacity: 1, scale: [1, 1.2, 0], rotateX: [0, -720, -1440, -3600], filter: ["blur(0px)", "blur(10px)", "blur(30px)"] }}
                  transition={{ duration: 1.5, ease: "easeInOut" }}
                  className={`relative w-72 h-96 md:w-96 md:h-[30rem] rounded-[2rem] overflow-hidden border-4 ${styles.border} shadow-[0_0_150px_rgba(255,255,255,0.4)] flex items-center justify-center bg-black`}
                >
                  {giftData.photoUrls && giftData.photoUrls.length > 0 && (
                    <img src={giftData.photoUrls[giftData.photoUrls.length - 1]} className="absolute inset-0 w-full h-full object-cover opacity-50" />
                  )}
                  <Heart className="w-32 h-32 text-pink-500 animate-pulse relative z-10" />
                </motion.div>
              )}
            </AnimatePresence>
            
          </motion.div>
          )
        )}

        {/* STAGE 4: REASONS WHY (Floating Bubbles) */}
        {stage === (giftData?.questions ? giftData.questions.length : 0) + 2 && (
          <motion.div key="reasons" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:1}} className="w-full h-full flex flex-col items-center justify-center z-10 min-h-[60vh]">
            <h1 className={`text-3xl md:text-5xl ${styles.font} italic opacity-90 font-light mb-3 text-center`}>
              {getSeasonalTemplateById(giftData?.occasion)?.reasonsHeading || (giftData?.occasion === "proposal" ? "My Promises to You..." : giftData?.occasion === "birthday" ? "My Birthday Wishes..." : giftData?.occasion === "family" ? "Things I Appreciate About You..." : "Why I love you...")}
            </h1>
            <p className="text-xs md:text-sm opacity-60 mb-10 text-center font-sans tracking-wide">
              Tap each bubble to reveal, or skip straight to the letter 💌
            </p>
            
            <div className="relative w-full max-w-md h-64 flex flex-col items-center justify-center">
              {giftData.reasons.map((reason, idx) => {
                const positions = [
                  { x: -80, y: -40, delay: 0 },
                  { x: 80, y: 20, delay: 0.3 },
                  { x: 0, y: -100, delay: 0.6 }
                ];
                const pos = positions[idx % positions.length];
                const isPopped = Boolean(poppedReasons[idx]);
                
                return (
                  <motion.button
                    key={idx}
                    type="button"
                    initial={{ scale: 0, opacity: 0, x: 0, y: 0 }}
                    animate={{ 
                      scale: isPopped ? 1.5 : [1, 1.1, 1],
                      opacity: isPopped ? 0 : 1,
                      x: isPopped ? pos.x : [pos.x, pos.x + 30, pos.x - 20, pos.x], 
                      y: isPopped ? pos.y : [pos.y, pos.y - 40, pos.y + 30, pos.y],
                      backgroundColor: isPopped ? "transparent" : ["rgba(255,255,255,0.05)", "rgba(236,72,153,0.2)", "rgba(56,189,248,0.2)", "rgba(255,255,255,0.05)"]
                    }}
                    transition={{
                      scale: { duration: isPopped ? 0.3 : 2, repeat: isPopped ? 0 : Infinity, ease: "easeInOut" },
                      opacity: { duration: 0.3 },
                      x: { duration: 5 + idx, repeat: isPopped ? 0 : Infinity, ease: "easeInOut" },
                      y: { duration: 6 + idx, repeat: isPopped ? 0 : Infinity, ease: "easeInOut" },
                      backgroundColor: { duration: 4, repeat: isPopped ? 0 : Infinity, ease: "linear" }
                    }}
                    onClick={() => popReason(idx)}
                    className={`absolute w-32 h-32 rounded-full backdrop-blur-xl border ${styles.border} flex items-center justify-center shadow-[0_0_30px_rgba(255,255,255,0.1)] hover:border-pink-400 transition-colors p-4 z-20 ${isPopped ? 'pointer-events-none' : 'cursor-pointer active:scale-95'}`}
                  >
                    <span className="text-sm font-bold text-center line-clamp-3 tracking-wider uppercase text-slate-900 dark:text-white/80">Tap Me</span>
                  </motion.button>
                );
              })}
              
              {/* Display popped reasons text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 pointer-events-none">
                {giftData.reasons.map((reason, idx) => (
                  <AnimatePresence key={`text-${idx}`}>
                    {poppedReasons[idx] && (
                      <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} className="text-xl md:text-2xl font-bold text-center bg-white dark:bg-black/50 px-6 py-2 rounded-full backdrop-blur-md">
                        {reason}
                      </motion.div>
                    )}
                  </AnimatePresence>
                ))}
              </div>
            </div>

            <div className="mt-14 flex flex-col items-center gap-3 z-30">
              {giftData.reasons.length > 0 && giftData.reasons.every((_, i) => poppedReasons[i]) ? (
                <motion.button 
                  initial={{opacity:0, scale:0.9, y:15}} 
                  animate={{opacity:1, scale:1, y:0}} 
                  onClick={() => setStage(prev => prev + 1)} 
                  className={`px-8 py-3.5 bg-gradient-to-r ${styles.accentGradient} rounded-full font-bold shadow-xl hover:scale-105 active:scale-95 transition-all text-slate-900 dark:text-white text-lg flex items-center gap-2`}
                >
                  Read My Letter <ArrowRight className="w-5 h-5" />
                </motion.button>
              ) : (
                <button 
                  type="button"
                  onClick={() => setStage(prev => prev + 1)} 
                  className="px-6 py-2.5 rounded-full border border-slate-300 dark:border-white/20 hover:border-pink-500/50 text-xs sm:text-sm font-medium opacity-75 hover:opacity-100 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 backdrop-blur-sm"
                >
                  Skip to Letter 💌 <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* STAGE 5: FINAL LETTER */}
        {stage === (giftData?.questions ? giftData.questions.length : 0) + 3 && (
          <motion.div key="letter" initial={{opacity:0, y:40}} animate={{opacity:1, y:0}} transition={{duration:1.5}} className={`w-full max-w-2xl bg-white/90 dark:bg-black/60 backdrop-blur-2xl border ${styles.border} p-6 md:p-12 rounded-[3rem] shadow-2xl relative z-10 text-center mt-12 mb-12`}>
            {/* Lively Corner Stickers */}
            <motion.span animate={{ rotate: [-8, 8, -8], y: [0, -4, 0] }} transition={{ duration: 3, repeat: Infinity }} className="absolute -top-4 -left-2 text-3xl sm:text-4xl select-none pointer-events-none drop-shadow">
              {giftData?.occasion === "new-year" ? "🎆" : giftData?.occasion === "family" ? "🏆" : giftData?.occasion === "proposal" ? "💍" : "💌"}
            </motion.span>
            <motion.span animate={{ scale: [1, 1.15, 1], rotate: [8, 16, 8] }} transition={{ duration: 2.6, repeat: Infinity }} className="absolute -top-4 -right-2 text-2xl sm:text-3xl select-none pointer-events-none drop-shadow">
              ✨
            </motion.span>
            <motion.span animate={{ y: [0, -4, 0], rotate: [-10, -2, -10] }} transition={{ duration: 3.4, repeat: Infinity }} className="absolute -bottom-3 -left-2 text-2xl sm:text-3xl select-none pointer-events-none drop-shadow">
              {giftData?.occasion === "new-year" ? "🥂" : "🌹"}
            </motion.span>
            <motion.span animate={{ scale: [1, 1.12, 1], rotate: [6, -6, 6] }} transition={{ duration: 2.8, repeat: Infinity }} className="absolute -bottom-3 -right-2 text-2xl sm:text-3xl select-none pointer-events-none drop-shadow">
              {giftData?.occasion === "new-year" ? "🚀" : "💕"}
            </motion.span>

            <div className="relative z-10 flex flex-col items-center">
              
              <Heart className={`w-16 h-16 ${styles.heart} mx-auto mb-8 animate-pulse`} />
              
              <h2 className={`text-2xl md:text-4xl ${styles.font} italic mb-10 text-transparent bg-clip-text bg-gradient-to-r ${styles.accentGradient}`}>
                My dearest {giftData.recipientName},
              </h2>
              
              <div className="text-base md:text-xl opacity-90 leading-loose whitespace-pre-wrap font-medium mb-12 text-left">
                {giftData.letter}
              </div>

              {/* Group Appreciation Signatures (Office / Team / Family Board) */}
              {giftData?.occasion === "family" && giftData?.wishes?.length > 0 && (
                <div className="w-full text-left mb-10 pt-6 border-t border-white/10 space-y-4">
                  <h3 className={`text-lg font-bold ${styles.accentText} flex items-center gap-2`}>
                    <span>🏆 Words of Appreciation ({giftData.wishes.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {giftData.wishes.map((w, i) => (
                      <div key={w.id || i} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                        {w.photoUrl && (
                          <img src={w.photoUrl} alt={w.authorName} className="w-full h-32 object-cover rounded-xl mb-2" />
                        )}
                        <p className="text-sm italic opacity-90">"{w.message}"</p>
                        <p className="text-xs font-semibold opacity-70">
                          — {w.authorName}{w.relationship ? ` (${w.relationship})` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <div className={`pt-8 border-t ${styles.border} text-right w-full`}>
                <p className={`text-2xl ${styles.font} italic ${styles.accentText} whitespace-pre-wrap`}>
                  {giftData.signOff}
                </p>
              </div>
              {(giftData?.tier !== "free" || giftData?.occasion === "proposal") && (
                <div className="mt-12 w-full flex justify-center">
                  <button onClick={() => setStage(prev => prev + 1)} className={`px-8 py-4 bg-gradient-to-r ${styles.accentGradient} rounded-full font-bold shadow-lg hover:scale-105 transition-transform text-white text-lg flex items-center justify-center gap-2`}>
                    Continue <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* STAGE: PROPOSAL (ONLY IF OCCASION === PROPOSAL) */}
        {stage === (giftData?.questions ? giftData.questions.length : 0) + 4 && giftData?.occasion === 'proposal' && (
          <motion.div key="proposal" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:2}} className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 bg-black/90 backdrop-blur-xl">
            <motion.div initial={{opacity:0, scale:0.9, y: 50}} animate={{opacity:1, scale:1, y: 0}} transition={{delay: 1, duration:2}} className="flex flex-col items-center w-full max-w-2xl">
              <h1 className={`text-4xl md:text-7xl font-serif italic text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.8)] font-light leading-relaxed mb-12`}>Will you marry me? 💍</h1>
              <div className="flex flex-col md:flex-row gap-6 w-full max-w-md">
                <button 
                  onClick={() => {
                    confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 }, colors: ['#FFD700', '#FFA500', '#FF69B4', '#FFFFFF'] });
                    confetti({ particleCount: 100, spread: 120, origin: { y: 0.3 }, colors: ['#FFD700', '#FFA500', '#FF69B4', '#FFFFFF'] });
                    if (giftData?.tier !== "free") {
                      setStage(prev => prev + 1);
                    } else {
                      setStage(prev => prev - 1);
                    }
                  }} 
                  className="w-full py-5 bg-white text-black rounded-full font-bold text-2xl shadow-[0_0_40px_rgba(255,255,255,0.6)] hover:scale-110 transition-transform"
                >
                  YES! ❤️
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* STAGE: REACTION BOOTH (Paid standard / VIP tiers only) */}
        {giftData?.tier !== "free" && stage === (giftData?.questions ? giftData.questions.length : 0) + (giftData?.occasion === 'proposal' ? 5 : 4) && (
          <motion.div key="reaction" initial={{opacity:0, scale:0.9}} animate={{opacity:1, scale:1}} className={`w-full max-w-xl ${styles.glass} p-8 md:p-12 rounded-[3rem] border ${styles.border} text-center shadow-2xl relative z-10`}>
            {reactionSent ? (
              <div className="flex flex-col items-center justify-center py-8">
                <motion.div 
                  initial={{ scale: 0 }} 
                  animate={{ scale: 1 }} 
                  transition={{ type: "spring", damping: 15 }} 
                  className="w-20 h-20 bg-pink-500/20 text-pink-400 rounded-full flex items-center justify-center mb-6 border border-pink-500/30 shadow-lg shadow-pink-500/20"
                >
                  <Heart className="w-10 h-10 fill-pink-500 text-pink-500" />
                </motion.div>
                <h2 className={`text-3xl md:text-5xl ${styles.font} italic mb-4`}>Delivered with Love! ❤️</h2>
                <p className="text-lg opacity-80 max-w-md mx-auto leading-relaxed mb-6">
                  Your reaction has been sent directly to <span className={`${styles.accentText} font-semibold`}>{giftData.creatorName}</span>'s inbox!
                </p>
                <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-sm opacity-70">
                  💌 Thank you for experiencing this gift
                </div>
              </div>
            ) : (
              <>
                <h2 className={`text-3xl md:text-5xl ${styles.font} italic mb-6`}>Leave a Reaction</h2>
                <p className="text-lg opacity-80 mb-10">
                  Record a voice note or write a message to let {giftData.creatorName} know you received this!
                </p>
                
                <div className="flex flex-col gap-6">
                  {!isRecording && audioChunks.length === 0 && (
                    <button onClick={startRecording} className="w-full py-4 bg-pink-500 hover:bg-pink-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-colors">
                      🎤 Record Voice Note
                    </button>
                  )}
                  
                  {isRecording && (
                    <div className="w-full py-4 bg-red-500/20 text-red-500 rounded-2xl font-bold flex flex-col items-center justify-center gap-2 animate-pulse border border-red-500/50">
                      <span>Recording... {recordingTime}s</span>
                      <button onClick={stopRecording} className="px-4 py-2 bg-red-500 text-white rounded-full text-sm mt-2">Stop</button>
                    </div>
                  )}
                  
                  {audioChunks.length > 0 && !isRecording && (
                    <div className="w-full py-4 bg-green-500/20 text-green-500 rounded-2xl font-bold flex flex-col items-center border border-green-500/50">
                      <span>Voice Note Ready! 🎵</span>
                      <button onClick={() => submitReaction('voice', new Blob(audioChunks, { type: 'audio/webm' }))} disabled={isSubmittingReaction} className="mt-4 px-6 py-2 bg-green-500 text-white rounded-full disabled:opacity-50">
                        {isSubmittingReaction ? "Sending..." : "Send Voice Note"}
                      </button>
                    </div>
                  )}

                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200 dark:border-white/20"></div></div>
                    <div className="relative flex justify-center text-sm"><span className="px-3 bg-white dark:bg-black text-slate-500 dark:text-white/50 rounded-full">OR</span></div>
                  </div>
                  
                  <textarea 
                    value={reactionText} 
                    onChange={e => setReactionText(e.target.value)} 
                    placeholder="Type a message instead..." 
                    className="w-full bg-slate-50 dark:bg-black/50 border border-slate-200 dark:border-white/20 rounded-xl p-4 text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-pink-500 resize-none h-32"
                  />
                  <button onClick={() => submitReaction('text')} disabled={!reactionText || isSubmittingReaction} className="w-full py-4 bg-slate-900 text-white dark:bg-white dark:text-black rounded-2xl font-bold disabled:opacity-50 hover:opacity-90 transition-opacity">
                    {isSubmittingReaction ? "Sending..." : "Send Message"}
                  </button>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* REPORT CONTENT TRIGGER BUTTON */}
      <div className="fixed bottom-3 right-3 z-40">
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/90 backdrop-blur-md border border-white/15 hover:border-white/30 text-white/50 hover:text-white/90 text-[11px] font-medium transition-all shadow-lg"
            title="Report inappropriate content"
          >
            <Flag className="w-3 h-3 text-red-400" />
            <span>Report Content</span>
          </button>
        </div>

        {/* REPORT ABUSE MODAL */}
        <AnimatePresence>
          {showReportModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-2xl relative"
              >
                <button
                  type="button"
                  onClick={() => { setShowReportModal(false); setReportSubmitted(false); }}
                  className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>

                {reportSubmitted ? (
                  <div className="py-8 text-center space-y-4">
                    <div className="w-14 h-14 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30">
                      <Check className="w-7 h-7" />
                    </div>
                    <h3 className="text-xl font-bold">Report Received</h3>
                    <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                      Thank you for letting us know. Our Trust & Safety team takes abuse seriously and will review this LoveLink immediately.
                    </p>
                    <button
                      type="button"
                      onClick={() => { setShowReportModal(false); setReportSubmitted(false); }}
                      className="mt-4 px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-full text-xs font-semibold"
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReportSubmit} className="space-y-4">
                    <div className="flex items-center gap-2 text-red-400">
                      <ShieldAlert className="w-5 h-5" />
                      <h3 className="text-lg font-bold">Report this LoveLink</h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      LoveLink prohibits harassment, cyberbullying, doxxing, non-consensual media, and fraudulent use.
                    </p>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                        Reason for Report
                      </label>
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-red-500"
                      >
                        <option value="Harassment or Bullying">Harassment or Cyberbullying</option>
                        <option value="Non-consensual or Inappropriate Imagery">Non-consensual or Inappropriate Imagery</option>
                        <option value="Doxxing or Privacy Violation">Doxxing or Privacy Violation</option>
                        <option value="Spam, Scam, or Impersonation">Spam, Scam, or Impersonation</option>
                        <option value="Other Policy Violation">Other Policy Violation</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-2">
                        Additional Details (Optional)
                      </label>
                      <textarea
                        value={reportDetails}
                        onChange={(e) => setReportDetails(e.target.value)}
                        placeholder="Help us understand the issue..."
                        rows={3}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-white outline-none focus:border-red-500 resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowReportModal(false)}
                        className="px-4 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingReport}
                        className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all disabled:opacity-50"
                      >
                        {isSubmittingReport ? "Submitting..." : "Submit Report"}
                      </button>
                    </div>
                  </form>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Free Tier Watermark Badge */}
        {giftData?.tier === "free" && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-semibold hover:bg-black/95 hover:scale-105 transition-all shadow-xl flex items-center gap-2"
            >
              <span>Made with <strong className="text-pink-400">LoveLink</strong></span>
              <span className="text-white/40">•</span>
              <span className="text-pink-300">Create yours free 💖</span>
            </a>
          </div>
        )}
    </div>
  );
}

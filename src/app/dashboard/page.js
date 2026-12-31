"use client";
import imageCompression from "browser-image-compression";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Heart, UploadCloud, ChevronRight, ChevronLeft, Sparkles, Image as ImageIcon, Music, Lock, MessageSquare, Loader2, Link as LinkIcon, Plus, X, Play, Pause, Check, Video, Shield, Crown, Gift } from "lucide-react";
import { Logo } from "@/components/Logo";
import { auth, db } from "../../lib/firebase";
import { collection, addDoc, serverTimestamp, query, where, getDocs, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

import { useRouter, useSearchParams } from "next/navigation";
import { PhotoUploader } from "../../components/PhotoUploader";
import { TriviaBuilder } from "../../components/TriviaBuilder";
import { MusicSelector } from "../../components/MusicSelector";
import { generateUniqueSlug } from "../../lib/slug";
import { QUICK_IDEAS_BY_OCCASION, LETTER_STARTERS_BY_OCCASION } from "../../lib/occasionTemplates";
import { getActiveSeasonalTemplate } from "../../lib/seasonalTemplates";

import { onAuthStateChanged } from "firebase/auth";

export default function Dashboard() {
  const router = useRouter();
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const initialEditId = searchParams?.get("edit") || null;
  const [editGiftId, setEditGiftId] = useState(initialEditId);
  const [isEditing, setIsEditing] = useState(Boolean(initialEditId));
  const [isLoadingGift, setIsLoadingGift] = useState(Boolean(initialEditId));
  const [step, setStep] = useState(1);
  const [isPublishing, setIsPublishing] = useState(false);
  const [previewSong, setPreviewSong] = useState(null);
  const [publishStatus, setPublishStatus] = useState("");
  const [publishedLink, setPublishedLink] = useState(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("edit");
      if (id && id !== editGiftId) {
        setEditGiftId(id);
        setIsEditing(true);
        setIsLoadingGift(true);
      }
    }
  }, [editGiftId]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && editGiftId) {
        const fetchGift = async () => {
          setIsLoadingGift(true);
          try {
            const docRef = doc(db, "gifts", editGiftId);
            const docSnap = await getDoc(docRef);
            if (!docSnap.exists()) {
              alert("Gift not found.");
              router.push("/my-gifts");
              return;
            }
            if (docSnap.data().creatorId !== user.uid) {
              alert("You are not authorized to edit this gift.");
              router.push("/my-gifts");
              return;
            }
            const data = docSnap.data();
            const loadedData = {
              theme: data.theme || "blush",
              occasion: data.occasion || "standard",
              giftMode: data.giftMode || "solo",
              birthdayAge: data.birthdayAge || "",
              recipientName: data.recipientName || "",
              creatorName: data.creatorName || "",
              songQuery: data.songQuery || "",
              videoUrl: data.videoUrl || "",
              photoCaptions: data.photoCaptions || [],
              reasons: data.reasons || ["", "", ""],
              q1: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "", ...data.q1 },
              q2: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "", ...data.q2 },
              q3: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "", ...data.q3 },
              skipTrivia: data.skipTrivia || false,
              q4: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "", ...data.q4 },
              letter: data.letter || "",
              retentionMode: data.retentionMode || "forever",
              tier: data.tier || "standard",
            };
            setFormData(loadedData);
            if (data.photoUrls) setPhotoPreviews(data.photoUrls);
            
            // Automatically jump to Step 2 if editing
            setStep(2);
          } catch(e) { 
            console.error("Error fetching gift to edit:", e); 
            alert("Could not load gift details.");
            router.push("/my-gifts");
          } finally {
            setIsLoadingGift(false);
            // CRITICAL: isEditing remains true! Never reset to false while editing!
          }
        };
        fetchGift();
      }
    });
    return () => unsubscribe();
  }, [editGiftId, router]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) router.push("/login");
    });
    return () => unsubscribe();
  }, [router]);

  const [formData, setFormData] = useState({
    occasion: "standard",
    giftMode: "solo",
    birthdayAge: "",
    theme: "blush",
    recipientName: "",
    creatorName: "",
    songQuery: "/audio/romantic.mp3",
    videoUrl: "",
    q1: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "" },
    q2: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "" },
    q3: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "" },
    skipTrivia: false,
    q4: { type: "multiple_choice", question: "", correct: "", wrong1: "", wrong2: "" },
    reasons: ["", "", ""],
    letter: "",
    retentionMode: "forever",
    tier: "standard",
    photoCaptions: []
  });

  const [photos, setPhotos] = useState([]);
  const [photoPreviews, setPhotoPreviews] = useState([]);
  const [audioFile, setAudioFile] = useState(null);

  const updateForm = (key, value) => setFormData(prev => ({ ...prev, [key]: value }));
  const updateQuestion = (q, key, value) => setFormData(prev => ({ ...prev, [q]: { ...prev[q], [key]: value } }));
  const updateReason = (index, value) => {
    const newReasons = [...formData.reasons];
    newReasons[index] = value;
    setFormData(prev => ({ ...prev, reasons: newReasons }));
  };
  const updateCaption = (index, value) => {
    const newCaptions = [...formData.photoCaptions];
    newCaptions[index] = value;
    setFormData(prev => ({ ...prev, photoCaptions: newCaptions }));
  };

  const handlePhotoSelect = (e) => {
    const files = Array.from(e.target.files);
    const maxPhotos = (formData.tier || "standard") === "free" ? 1 : 10;
    if (photos.length + files.length > maxPhotos) {
      alert(
        maxPhotos === 1
          ? "Free Tier allows 1 photo max. Upgrade to Interactive 3D ($9.99) for up to 10 photos!"
          : "You can only upload up to 10 photos!"
      );
      return;
    }
    
    setPhotos(prev => [...prev, ...files]);
    setFormData(prev => ({
      ...prev,
      photoCaptions: [...prev.photoCaptions, ...Array(files.length).fill("")]
    }));
    
    const newPreviews = [];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        newPreviews.push(reader.result);
        if (newPreviews.length === files.length) {
          setPhotoPreviews(prev => [...prev, ...newPreviews]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (index) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoPreviews(prev => prev.filter((_, i) => i !== index));
    setFormData(prev => ({
      ...prev,
      photoCaptions: prev.photoCaptions.filter((_, i) => i !== index)
    }));
  };

  const handlePreview = () => {
    const isFree = (formData.tier || "standard") === "free";
    localStorage.setItem(
      "lovelink_draft",
      JSON.stringify({
        ...formData,
        songQuery: isFree ? "" : formData.songQuery,
        photoUrls: isFree ? photoPreviews.slice(0, 1) : photoPreviews,
        photoCaptions: isFree ? (formData.photoCaptions || []).slice(0, 1) : formData.photoCaptions,
      })
    );
    window.open("/gift/draft", "_blank");
  };

  

  const handlePublish = async () => {
    if (!auth.currentUser) return router.push("/login");
    setIsPublishing(true);
    setPublishStatus("Starting...");
    
    try {
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Upload timed out. If you added large photos, try connecting to a faster network.")), 180000));
      
      const publishTask = async () => {
        const isAdmin = auth.currentUser?.email === "ndignamadmin1@gmail.com" || auth.currentUser?.email === "admin@lovelink.app";
        const isFreeTier = (formData.tier || "standard") === "free";
        const shouldBypassPayment = isFreeTier || isAdmin; 

        let photoUrls = [];
        const photosToProcess = isFreeTier ? photos.slice(0, 1) : photos;

        if (photosToProcess.length > 0) {
          for (let i = 0; i < photosToProcess.length; i++) {
            const photo = photosToProcess[i];
            try {
              setPublishStatus(`Processing photo ${i + 1} of ${photosToProcess.length}...`);
              
              let dataUrl;
              try {
                // Compress image to lightweight, web-optimized size (~100KB)
                const compressOptions = {
                  maxSizeMB: 0.1,
                  maxWidthOrHeight: 1000,
                  useWebWorker: false,
                  fileType: "image/jpeg",
                  initialQuality: 0.75
                };
                const compressedBlob = await imageCompression(photo, compressOptions);
                dataUrl = await imageCompression.getDataUrlFromFile(compressedBlob);
              } catch (compErr) {
                console.warn("Compression fallback to FileReader", compErr);
                dataUrl = await new Promise((resolve) => {
                  const reader = new FileReader();
                  reader.onloadend = () => resolve(reader.result);
                  reader.readAsDataURL(photo);
                });
              }
              
              photoUrls.push(dataUrl);
            } catch (error) {
              console.error("Error on photo", i, error);
              setPublishStatus(`Failed on photo ${i + 1}: ${error.message}`);
              throw error;
            }
          }
        }

        let finalSongUrl = isFreeTier ? "" : formData.songQuery;
        if (!isFreeTier && formData.songQuery === "upload" && audioFile) {
          setPublishStatus("Processing audio file...");
          if (audioFile.size > 800 * 1024) {
            alert("Custom audio file is too large for the database (max 800KB). Please select a preset song or paste a YouTube link instead!");
            setIsPublishing(false);
            return;
          }
          finalSongUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(audioFile);
          });
        } else if (formData.songQuery === "upload") {
          finalSongUrl = "";
        }

        setPublishStatus("Saving to database...");
        let finalGiftId = editGiftId;
        const isMultiSub = photoUrls.length > 4;
        
        if (editGiftId) {
          setPublishStatus("Updating gift...");
          const docRef = doc(db, "gifts", editGiftId);
          const existingSnap = await getDoc(docRef);
          if (!existingSnap.exists()) {
            throw new Error("Gift not found.");
          }
          const existingData = existingSnap.data();
          if (existingData.creatorId !== auth.currentUser.uid) {
            throw new Error("You are not authorized to edit this gift.");
          }

          // STRICT SECURITY & ANTI-FRAUD:
          // Permanently lock recipientName, slug, and occasion so this paid gift cannot be transferred or reused for other people!
          const lockedRecipientName = existingData.recipientName;
          const lockedSlug = existingData.slug || await generateUniqueSlug(db, lockedRecipientName);
          const lockedOccasion = existingData.occasion || formData.occasion;
          const existingHasSubPhotos = existingData.hasSubPhotos ?? false;

          // Strip recipientName and occasion from formData before updating
          const { recipientName: _ignoreRecip, occasion: _ignoreOcc, ...safeFormData } = formData;

          await updateDoc(docRef, {
            ...safeFormData,
            recipientName: lockedRecipientName, // Enforce original recipient name
            slug: lockedSlug, // Enforce original slug
            occasion: lockedOccasion, // Enforce original occasion
            ...(photoUrls.length > 0 && {
              photoUrls: isFreeTier ? photoUrls.slice(0, 1) : (isMultiSub ? photoUrls.slice(0, 4) : photoUrls),
            }),
            ...(isFreeTier && { photoCaptions: (formData.photoCaptions || []).slice(0, 1) }),
            hasSubPhotos: !isFreeTier && (photoUrls.length > 0 ? isMultiSub : existingHasSubPhotos),
            songQuery: isFreeTier ? "" : finalSongUrl,
            updatedAt: serverTimestamp(),
          });
          
          if (photoUrls.length > 0 && isMultiSub) {
            setPublishStatus("Updating photo album...");
            for (let i = 0; i < photoUrls.length; i++) {
              await setDoc(doc(db, "gifts", editGiftId, "photos", `photo_${i}`), {
                url: photoUrls[i],
                caption: formData.photoCaptions[i] || "",
                order: i
              });
            }
          }
          
          setPublishStatus("Saved!");
          router.push('/my-gifts');
          return;
        } else {
          const autoSlug = await generateUniqueSlug(db, formData.recipientName);
          const docRef = await addDoc(collection(db, "gifts"), {
            ...formData,
            photoUrls: isMultiSub ? photoUrls.slice(0, 4) : photoUrls,
            photoCaptions: isFreeTier ? (formData.photoCaptions || []).slice(0, 1) : formData.photoCaptions,
            hasSubPhotos: isMultiSub,
            songQuery: finalSongUrl,
            slug: autoSlug,
            creatorId: auth.currentUser.uid,
            creatorEmail: auth.currentUser.email || "",
            createdAt: serverTimestamp(),
            paid: shouldBypassPayment,
            tier: formData.tier || "standard"
          });
          finalGiftId = docRef.id;
          
          if (isMultiSub) {
            setPublishStatus("Saving photo album...");
            for (let i = 0; i < photoUrls.length; i++) {
              await setDoc(doc(db, "gifts", finalGiftId, "photos", `photo_${i}`), {
                url: photoUrls[i],
                caption: formData.photoCaptions[i] || "",
                order: i
              });
            }
          }
          
          if (shouldBypassPayment) {
            setPublishStatus("Redirecting...");
            router.push(`/success?giftId=${finalGiftId}`);
            return;
          }
        }

        setPublishStatus("Initializing Payment...");
        const res = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            giftId: finalGiftId, 
            recipientName: formData.recipientName, 
            email: auth.currentUser?.email,
            tier: formData.tier || "standard"
          })
        });
        const data = await res.json();
        if (data.url) router.push(data.url);
        else throw new Error(data.error);
      };

      await Promise.race([publishTask(), timeoutPromise]);
    } catch (e) {
      console.error("Error publishing:", e);
      alert("Failed to save gift: " + e.message);
      setIsPublishing(false);
      setPublishStatus("");
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0a0a0a] text-slate-900 dark:text-white font-sans selection:bg-pink-500/30 pb-32">
      <nav className="w-full border-b border-slate-200 dark:border-white/10 bg-white dark:bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <Logo className="w-8 h-8 md:w-9 md:h-9 text-pink-500" />
              <span className="font-bold text-xl tracking-tight hidden sm:block">LoveLink Builder</span>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            {isEditing && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-500 dark:text-pink-400 text-xs font-semibold">
                Editing: {formData.recipientName || "Gift"}
              </span>
            )}
            <div className="text-sm text-slate-500 dark:text-gray-400 font-medium tracking-wide">Step {step} of 3</div>
            <a href="/my-gifts" className="text-sm font-semibold text-slate-900 dark:text-white/70 hover:text-slate-900 dark:text-white transition-colors">My Gifts</a>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-6 pt-12">
        {isLoadingGift ? (
          <div className="py-24 flex flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="w-8 h-8 text-pink-500 animate-spin" />
            <p className="text-sm text-slate-500 dark:text-gray-400 font-medium">Loading your gift details...</p>
          </div>
        ) : (
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div key="step1" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-10">
              {isEditing && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3 text-sm text-amber-700 dark:text-amber-300">
                  <Lock className="w-5 h-5 shrink-0 mt-0.5 text-amber-500" />
                  <div>
                    <p className="font-semibold">Editing Mode Active</p>
                    <p className="text-xs opacity-85 mt-0.5">
                      To prevent gift link reuse and protect your unique URL, the recipient name and occasion are locked for this gift. You can update your memories, photos, video clip, music, and love letter.
                    </p>
                  </div>
                </div>
              )}
              <div>
                <h1 className="text-3xl font-bold mb-2">{isEditing ? "Edit Gift Details" : "Let's set the mood."}</h1>
                <p className="text-slate-500 dark:text-gray-400">{isEditing ? "Update your theme and personal nickname." : "Choose a theme and tell us who this is for."}</p>
              </div>
              <div className="flex flex-row items-center justify-start gap-8 pt-2">
                {[
                  { id: 'blush', name: 'Blush', gradient: 'from-pink-400 to-rose-500', shadow: 'rgba(236,72,153,0.6)' },
                  { id: 'midnight', name: 'Midnight', gradient: 'from-indigo-900 to-purple-900', shadow: 'rgba(79,70,229,0.6)' },
                  { id: 'ocean', name: 'Ocean', gradient: 'from-cyan-400 to-blue-600', shadow: 'rgba(6,182,212,0.6)' }
                ].map((t) => (
                  <div key={t.id} className="flex flex-col items-center gap-3">
                    <button 
                      onClick={() => updateForm('theme', t.id)} 
                      className={`relative w-14 h-14 rounded-full transition-all duration-300 bg-gradient-to-br ${t.gradient} ${formData.theme === t.id ? 'ring-4 ring-offset-4 ring-offset-slate-50 dark:ring-offset-[#0a0a0a] ring-pink-500 scale-110' : 'hover:scale-105 opacity-80 hover:opacity-100'}`}
                      style={{ boxShadow: formData.theme === t.id ? `0 0 30px ${t.shadow}` : 'none' }}
                    />
                    <span className={`text-xs font-medium capitalize ${formData.theme === t.id ? 'text-pink-500 font-bold' : 'text-slate-500'}`}>{t.name}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600 dark:text-gray-300">What is the occasion?</label>
                  {isEditing && (
                    <span className="text-[11px] font-semibold text-slate-400 bg-slate-200/50 dark:bg-white/10 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Locked
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {[
                    ...(getActiveSeasonalTemplate() ? [{ ...getActiveSeasonalTemplate(), isSeasonal: true }] : []),
                    { id: 'standard', name: 'Just Because', emoji: '💌' },
                    { id: 'birthday', name: 'Birthday', emoji: '🎂' },
                    { id: 'anniversary', name: 'Anniversary', emoji: '🥂' },
                    { id: 'proposal', name: 'Proposal', emoji: '💍' },
                    { id: 'family', name: 'Appreciation', emoji: '🏆' }
                  ].map(occ => (
                    <button 
                      key={occ.id} 
                      type="button"
                      onClick={() => { 
                        if (isEditing) return;
                        updateForm('occasion', occ.id); 
                        if (occ.id === 'family' || occ.id === 'birthday') { 
                          updateForm('skipTrivia', true); 
                        } else { 
                          updateForm('skipTrivia', false); 
                        } 
                        if (occ.id === 'birthday') {
                          if (!formData.songQuery || formData.songQuery === '/audio/romantic.mp3') {
                            updateForm('songQuery', '/audio/happy-birthday.mp3');
                          }
                        }
                      }} 
                      disabled={isEditing}
                      className={`relative p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${formData.occasion === occ.id ? 'border-pink-500 bg-pink-500/10 text-pink-600 dark:text-pink-400 shadow-md' : 'border-slate-200 dark:border-white/10 hover:border-pink-500/50 bg-white dark:bg-white/5 text-slate-600 dark:text-gray-300'} ${isEditing && formData.occasion !== occ.id ? 'opacity-30 cursor-not-allowed hidden md:flex' : ''} ${isEditing && formData.occasion === occ.id ? 'cursor-default' : ''}`}
                    >
                      <span className="text-2xl">{occ.emoji}</span>
                      <span className="text-xs font-bold uppercase tracking-wider text-center">{occ.name}</span>
                      {occ.isSeasonal && !isEditing && (
                        <span className="absolute -top-3 bg-gradient-to-r from-emerald-500 to-amber-500 text-white text-[9px] px-2 py-1 rounded-full shadow-lg font-bold whitespace-nowrap">
                          ✨ Seasonal
                        </span>
                      )}
                      {occ.id === "family" && !isEditing && <span className="absolute -top-3 bg-pink-500 text-white text-[9px] px-2 py-1 rounded-full animate-bounce shadow-lg shadow-pink-500/50">Recommended</span>}
                    </button>
                  ))}
                </div>

                {/* Birthday & Appreciation Group / Solo Format Options */}
                {(formData.occasion === "birthday" || formData.occasion === "family") && (
                  <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-white/10">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex items-center justify-between">
                        <span>
                          {formData.occasion === "family"
                            ? "Appreciation & Congrats Format"
                            : "Birthday Celebration Type"}
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                          Kudoboard Mode
                        </span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => updateForm("giftMode", "solo")}
                          className={`p-4 rounded-2xl border-2 text-left transition-all ${
                            formData.giftMode !== "group"
                              ? "border-pink-500 bg-pink-500/10 shadow-sm"
                              : "border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-pink-500/40"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xl">{formData.occasion === "family" ? "🏆" : "🎁"}</span>
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {formData.occasion === "family" ? "1-on-1 Appreciation (Just Me)" : "Solo Keepsake (Just Me)"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-gray-400">
                            {formData.occasion === "family"
                              ? "Personal tribute for a boss, mentor, role model, or family member."
                              : "Personal 1-on-1 package with your photos, 3 wishes, and heartfelt birthday toast."}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => updateForm("giftMode", "group")}
                          className={`p-4 rounded-2xl border-2 text-left transition-all ${
                            formData.giftMode === "group"
                              ? "border-amber-500 bg-amber-500/10 shadow-sm ring-2 ring-amber-500/30"
                              : "border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:border-amber-500/40"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xl">{formData.occasion === "family" ? "🏢" : "🎉"}</span>
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {formData.occasion === "family" ? "Team / Group Appreciation" : "Squad Tribute (Group Card)"}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-gray-400">
                            {formData.occasion === "family"
                              ? "Perfect for offices & teams! Share a link so coworkers or family can all sign & congratulate together."
                              : "Multi-contributor! Get a shareable WhatsApp link so friends & coworkers can sign with cards."}
                          </p>
                        </button>
                      </div>
                    </div>

                    {formData.occasion === "birthday" && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-slate-600 dark:text-gray-300">
                          Milestone / Turning Age (Optional)
                        </label>
                        <span className="text-[11px] text-amber-500 font-medium">Ignites as burning number candles 🕯️</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={formData.birthdayAge || ""}
                          onChange={(e) => updateForm("birthdayAge", e.target.value)}
                          placeholder="e.g. 21, 25, 30, Sweet 16"
                          className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:border-pink-500 outline-none"
                        />
                        <div className="flex items-center gap-1 shrink-0">
                          {["18", "21", "25", "30", "50"].map((age) => (
                            <button
                              key={age}
                              type="button"
                              onClick={() => updateForm("birthdayAge", age)}
                              className="text-xs px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-pink-500 hover:text-white text-slate-700 dark:text-gray-300 transition-all font-semibold"
                            >
                              {age}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-600 dark:text-gray-300">
                      {formData.occasion === "birthday" ? "Who is the Birthday Star? 🎂" : formData.occasion === "proposal" ? "Who are you proposing to? 💍" : formData.occasion === "family" ? "Who are you appreciating / congratulating? 🏆" : "Who is this for?"}
                    </label>
                    {isEditing && (
                      <span className="text-[11px] font-semibold text-amber-500 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> Locked
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input 
                      type="text" 
                      value={formData.recipientName} 
                      onChange={(e) => {
                        if (!isEditing) updateForm('recipientName', e.target.value);
                      }} 
                      disabled={isEditing} 
                      readOnly={isEditing}
                      placeholder={formData.occasion === "birthday" ? "e.g. Jessica or Bro" : "e.g. Sarah"} 
                      className={`w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:border-pink-500 outline-none transition-all ${isEditing ? "opacity-60 cursor-not-allowed bg-slate-200/50 dark:bg-white/[0.03] select-none pr-10" : ""}`} 
                    />
                    {isEditing && (
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>
                  {isEditing && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5 font-medium">
                      <span>🔒 Recipient name cannot be changed to prevent link reuse.</span>
                    </p>
                  )}
                </div>
                <div className="space-y-3">
                  <label className="text-sm font-medium text-slate-600 dark:text-gray-300">
                    {(formData.occasion === "birthday" || formData.occasion === "family") && formData.giftMode === "group" ? "Your Name / Organizer / Team Name" : "Your Name / Nickname"}
                  </label>
                  <input type="text" value={formData.creatorName} onChange={(e) => updateForm('creatorName', e.target.value)} placeholder="e.g. John or Team Marketing" className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:border-pink-500 outline-none" />
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-10">
              <div>
                <h1 className="text-3xl font-bold mb-2">
                  {formData.occasion === "birthday" ? "Soundtrack & Celebration Vibe" : formData.occasion === "family" ? "Acoustic Memories & Music" : "Music & Memories"}
                </h1>
                <p className="text-slate-500 dark:text-gray-400">
                  {formData.occasion === "birthday" ? "Choose the song that plays as the 3D box opens." : "Add their favorite song and inside jokes."}
                </p>
              </div>
              <MusicSelector 
                formData={formData} 
                updateForm={updateForm} 
                previewSong={previewSong} 
                setPreviewSong={setPreviewSong} 
                setAudioFile={setAudioFile} 
              />
              
              {formData.occasion === "birthday" ? (
                formData.giftMode === "group" ? (
                  <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/10 via-pink-500/10 to-purple-500/10 border border-amber-500/30 space-y-3">
                    <div className="flex items-center gap-2 text-amber-500 font-bold text-base">
                      <span className="text-xl">🎉</span>
                      <span>Squad Tribute Link Ready After Publish</span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
                      You are the organizer! Once you publish, you will get an instant invite link to paste in your WhatsApp group, Slack, or iMessage. Everyone in your group can upload their photo and birthday wish without needing an account.
                    </p>
                    <div className="p-3 rounded-xl bg-white/60 dark:bg-black/40 border border-white/20 text-xs text-slate-500 dark:text-gray-400 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>You can also add your own photos and personal birthday wishes in Step 3!</span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div 
                      className="flex items-center justify-between p-6 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-3xl cursor-pointer hover:border-pink-500/50 transition-colors"
                      onClick={() => updateForm('skipTrivia', !formData.skipTrivia)}
                    >
                      <div>
                        <h3 className="font-bold text-base flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-pink-500" />
                          <span>Include Fun Birthday Mini-Quiz / Inside Jokes (Optional)</span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                          {formData.skipTrivia ? "Currently skipped (Recipient goes straight to memories & wishes)." : "Enabled: Recipient must answer your funny birthday inside jokes before unlocking!"}
                        </p>
                      </div>
                      <div className={`w-12 h-6 rounded-full flex items-center p-1 transition-colors ${!formData.skipTrivia ? 'bg-pink-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                        <div className={`w-4 h-4 bg-white rounded-full transition-transform ${!formData.skipTrivia ? 'translate-x-6' : 'translate-x-0'}`} />
                      </div>
                    </div>

                    {!formData.skipTrivia && (
                      <TriviaBuilder 
                        formData={formData} 
                        updateForm={updateForm} 
                        updateQuestion={updateQuestion} 
                      />
                    )}
                  </div>
                )
              ) : (
                <TriviaBuilder 
                  formData={formData} 
                  updateForm={updateForm} 
                  updateQuestion={updateQuestion} 
                />
              )}
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step3" initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} exit={{opacity:0, x:-20}} className="space-y-10">
              <div>
                <h1 className="text-3xl font-bold mb-2">
                  {formData.occasion === "birthday" ? "Memories & Birthday Wishes" : formData.occasion === "family" ? "Generational Keepsake" : "The Deep Journey."}
                </h1>
                <p className="text-slate-500 dark:text-gray-400">
                  {formData.occasion === "birthday" 
                    ? "Polaroid flip cards, 3 wishes for the year ahead, and your birthday toast."
                    : formData.occasion === "family"
                    ? "Cherished family photos, heartfelt appreciations, and your permanent letter."
                    : "Photos, reasons why you love them, and the final letter."}
                </p>
              </div>

              {/* Memory Carousel Photos */}
              <PhotoUploader 
                formData={formData} 
                updateCaption={updateCaption} 
                photoPreviews={photoPreviews} 
                handlePhotoSelect={handlePhotoSelect} 
                removePhoto={removePhoto} 
              />

              {/* Special Video Memory (Optional) */}
              <div className="space-y-3 p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5">
                <div className="flex items-center gap-2">
                  <Video className="w-4 h-4 text-pink-500" />
                  <label className="text-sm font-semibold text-slate-800 dark:text-white">
                    Special Video Memory (Optional)
                  </label>
                  <span className="text-[10px] uppercase font-bold text-pink-500 bg-pink-500/10 px-2 py-0.5 rounded-full border border-pink-500/20">Optional</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-gray-400">
                  Paste a link to a YouTube Shorts, YouTube, or direct video clip to play in Memory Lane alongside your photos.
                </p>
                <input 
                  type="text" 
                  value={formData.videoUrl || ""} 
                  onChange={(e) => updateForm('videoUrl', e.target.value)} 
                  placeholder="e.g. https://www.youtube.com/shorts/... or https://youtube.com/watch?v=..." 
                  className="w-full bg-white dark:bg-black/50 border border-slate-300 dark:border-white/20 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-pink-500 transition-colors" 
                />
              </div>

              {/* Reasons / Birthday Wishes / Promises */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600 dark:text-gray-300 flex items-center gap-2">
                    <Heart className="w-4 h-4 text-pink-400" />
                    <span>
                      {formData.occasion === "proposal"
                        ? "3 Promises For Our Future"
                        : formData.occasion === "birthday"
                        ? `3 Birthday Wishes for ${formData.recipientName || "them"}`
                        : formData.occasion === "anniversary"
                        ? "3 Chapters of Our Love (Crystal Petals)"
                        : formData.occasion === "family"
                        ? "3 Things I Appreciate About You"
                        : "3 Reasons I Love You"}
                    </span>
                  </label>
                  {formData.occasion === "birthday" && (
                    <span className="text-[11px] text-amber-500 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-full">
                      Floating 3D Bubbles
                    </span>
                  )}
                </div>

                {/* 1-Click Quick-Fill Suggestions (Tailored per Occasion) */}
                {(QUICK_IDEAS_BY_OCCASION[formData.occasion] || QUICK_IDEAS_BY_OCCASION.standard) && (
                  <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-2xl bg-amber-500/5 border border-amber-500/15">
                    <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mr-1 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        {formData.occasion === "birthday"
                          ? "Quick wish ideas:"
                          : formData.occasion === "anniversary"
                          ? "Quick chapter ideas:"
                          : formData.occasion === "proposal"
                          ? "Quick promise ideas:"
                          : formData.occasion === "family"
                          ? "Quick appreciation ideas:"
                          : "Quick reason ideas:"}
                      </span>
                    </span>
                    {(QUICK_IDEAS_BY_OCCASION[formData.occasion] || QUICK_IDEAS_BY_OCCASION.standard).map((idea, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          const emptyIndex = formData.reasons.findIndex((r) => !r.trim());
                          const targetIdx = emptyIndex !== -1 ? emptyIndex : idx % 3;
                          updateReason(targetIdx, idea);
                        }}
                        className="text-[11px] bg-white dark:bg-white/10 hover:bg-amber-500 hover:text-white border border-slate-200 dark:border-white/10 rounded-full px-2.5 py-1 text-slate-700 dark:text-gray-300 transition-all font-normal"
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  {[0, 1, 2].map(i => (
                    <input 
                      key={i} 
                      type="text" 
                      value={formData.reasons[i]} 
                      onChange={(e) => updateReason(i, e.target.value)} 
                      placeholder={
                        formData.occasion === "birthday"
                          ? `Wish #${i + 1}... (e.g. ${i === 0 ? "That career breakthrough you deserve" : i === 1 ? "Unstoppable health and joy" : "More spontaneous late night adventures"})`
                          : formData.occasion === "proposal"
                          ? `Promise #${i + 1}... (e.g. I promise to always listen and stand with you)`
                          : formData.occasion === "anniversary"
                          ? `Chapter #${i + 1}... (e.g. The night we talked until sunrise)`
                          : formData.occasion === "family"
                          ? `Appreciation #${i + 1}... (e.g. Always believing in me when I doubted myself)`
                          : `Reason #${i + 1}... (e.g. Your beautiful smile)`
                      } 
                      className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-pink-500 transition-colors" 
                    />
                  ))}
                </div>
              </div>

              {/* Love Letter / Birthday Toast */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600 dark:text-gray-300 flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-pink-400" />
                    <span>
                      {formData.occasion === "proposal" 
                        ? "The Big Proposal Letter" 
                        : formData.occasion === "birthday" 
                        ? "The Birthday Toast & Card Message" 
                        : formData.occasion === "family"
                        ? "Appreciation & Congrats Letter"
                        : "Final Love Letter"}
                    </span>
                  </label>
                  {formData.occasion === "birthday" && (
                    <span className="text-[11px] text-pink-500 font-semibold bg-pink-500/10 px-2 py-0.5 rounded-full">
                      Sealed in Envelope
                    </span>
                  )}
                </div>

                {/* Pre-Message Tone Starters (Tailored per Occasion) */}
                {(LETTER_STARTERS_BY_OCCASION[formData.occasion] || LETTER_STARTERS_BY_OCCASION.standard) && (
                  <div className="space-y-2">
                    <span className="text-xs text-slate-500 dark:text-gray-400">Choose a starter tone to pre-fill your message:</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(LETTER_STARTERS_BY_OCCASION[formData.occasion] || LETTER_STARTERS_BY_OCCASION.standard).map((starter, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => updateForm('letter', starter.text)}
                          className={`p-3 rounded-xl border text-left transition-all ${starter.toneClass}`}
                        >
                          <div className="font-bold text-xs">{starter.label}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{starter.preview}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <textarea 
                  rows={6} 
                  value={formData.letter} 
                  onChange={(e) => updateForm('letter', e.target.value)} 
                  placeholder={formData.occasion === "birthday" ? "Write your heartfelt birthday wishes or toasts here..." : "Pour your heart out here..."} 
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-6 py-5 text-slate-900 dark:text-white outline-none resize-none focus:border-pink-500 transition-colors" 
                />
              </div>

              {/* Experience Tier Selector */}
              <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600 dark:text-gray-300 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-pink-400" /> Choose Experience Tier
                  </label>
                  <span className="text-[11px] font-semibold text-pink-500 bg-pink-500/10 px-2.5 py-0.5 rounded-full">
                    No Subscriptions • One-Time
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-gray-400">
                  Select the experience level for this keepsake. You can start free or unlock 3D and Hollywood cinematic intros.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[
                    {
                      id: "free",
                      title: "Free Teaser",
                      price: "$0",
                      badge: "100% Free",
                      badgeColor: "bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-gray-300",
                      icon: <Gift className="w-5 h-5 text-slate-500 dark:text-gray-400" />,
                      features: [
                        "1 hero photo",
                        "Heartfelt letter & toast",
                        "Basic greeting card mode",
                        "LoveLink watermark"
                      ]
                    },
                    {
                      id: "standard",
                      title: "Interactive 3D",
                      price: "$9.99",
                      badge: "Most Popular",
                      badgeColor: "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm",
                      icon: <Sparkles className="w-5 h-5 text-pink-500" />,
                      features: [
                        "Interactive 3D unboxing / flower",
                        "Up to 10 HD photos & captions",
                        "Atmospheric music / song",
                        "Squad invites (Kudoboard)",
                        "Zero watermark"
                      ]
                    },
                    {
                      id: "vip",
                      title: "Cinematic VIP",
                      price: "$24.99",
                      badge: "Hollywood VIP",
                      badgeColor: "bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-extrabold shadow-sm",
                      icon: <Crown className="w-5 h-5 text-amber-500" />,
                      features: [
                        "4K AI Cinema Movie Intro",
                        "Unlimited photos & video clips",
                        "Custom soundtrack upload",
                        "VIP gold effects & particles",
                        "100% lifetime cloud archival"
                      ]
                    }
                  ].map((tier) => {
                    const isSelected = (formData.tier || "standard") === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => updateForm('tier', tier.id)}
                        className={`relative p-5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'border-pink-500 bg-pink-500/10 shadow-lg ring-1 ring-pink-500/30'
                            : 'border-slate-200 dark:border-white/10 hover:border-pink-500/40 bg-white dark:bg-white/5'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <div className="p-2 rounded-xl bg-slate-100 dark:bg-white/5">
                              {tier.icon}
                            </div>
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${tier.badgeColor}`}>
                              {tier.badge}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between mt-1 mb-2">
                            <h4 className="text-base font-bold text-slate-900 dark:text-white">{tier.title}</h4>
                            <span className="text-lg font-black text-pink-500 dark:text-pink-400">{tier.price}</span>
                          </div>
                          <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-gray-300">
                            {tier.features.map((feat, i) => (
                              <li key={i} className="flex items-center gap-1.5">
                                <Check className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {isSelected && (
                          <div className="mt-4 pt-2 border-t border-pink-500/20 text-center text-[11px] font-bold text-pink-600 dark:text-pink-400 flex items-center justify-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Selected Tier
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
                {(formData.tier || "standard") === "free" && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
                    <strong>Free Tier Rules:</strong> Your gift will render as a clean flat card with <strong>1 photo max</strong>, <strong>no music</strong>, <strong>no 3D animations / trivia</strong>, <strong>no Reaction Booth</strong>, and a <strong>LoveLink watermark</strong>.
                    {(photos.length > 1 || photoPreviews.length > 1 || formData.songQuery) && (
                      <span className="block mt-1 font-semibold">
                        Note: Any extra photos beyond your 1st photo and any selected song will be excluded on Free Tier.
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Privacy & Data Retention Mode */}
              <div className="space-y-4 pt-6 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-600 dark:text-gray-300 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-pink-400" /> Privacy &amp; Data Retention
                  </label>
                  <span className="text-[11px] font-semibold text-pink-500 bg-pink-500/10 px-2.5 py-0.5 rounded-full">
                    Your Control
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-gray-400">
                  Choose how long this LoveLink lives online. You can also permanently delete it anytime from your dashboard.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: "forever",
                      title: "Permanent Keepsake",
                      badge: "Most Popular",
                      desc: "Hosted forever in the cloud. Timeless digital memories.",
                      icon: "🌟"
                    },
                    {
                      id: "7days",
                      title: "7-Day Capsule",
                      badge: "Self-Destruct",
                      desc: "Auto-deletes 7 days after your recipient first opens it.",
                      icon: "⏳"
                    },
                    {
                      id: "burn",
                      title: "Burn After Reading",
                      badge: "Maximum Privacy",
                      desc: "Auto-wipes within 24 hours of first view. Complete discretion.",
                      icon: "🔥"
                    }
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => updateForm('retentionMode', mode.id)}
                      className={`relative p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between ${
                        (formData.retentionMode || 'forever') === mode.id
                          ? 'border-pink-500 bg-pink-500/10 shadow-md'
                          : 'border-slate-200 dark:border-white/10 hover:border-pink-500/50 bg-white dark:bg-white/5'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xl">{mode.icon}</span>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            (formData.retentionMode || 'forever') === mode.id
                              ? 'bg-pink-500 text-white'
                              : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-gray-400'
                          }`}>
                            {mode.badge}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-1">{mode.title}</h4>
                        <p className="text-[11px] text-slate-500 dark:text-gray-400 leading-snug">{mode.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        )}
      </main>

      <div className="fixed bottom-0 left-0 w-full bg-white dark:bg-black/80 backdrop-blur-xl border-t border-slate-200 dark:border-white/10 py-4 px-8 z-50">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button onClick={() => setStep(s => s > 1 ? s - 1 : 1)} className={`flex items-center gap-2 font-medium ${step === 1 ? 'text-gray-600' : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:text-white'}`} disabled={step === 1}>
            <ChevronLeft className="w-5 h-5" /> Back
          </button>
          {step < 3 ? (
            <button onClick={() => setStep(s => s + 1)} className="flex items-center gap-2 bg-slate-900 text-white dark:bg-white dark:text-black px-8 py-3 rounded-full font-semibold hover:bg-slate-800 dark:hover:bg-gray-200">
              Continue <ChevronRight className="w-5 h-5" />
            </button>
          ) : (
            <div className="flex gap-4">
              <button onClick={handlePreview} className="hidden md:flex items-center gap-2 text-slate-900 dark:text-white/70 hover:text-slate-900 dark:text-white px-6 py-3 font-medium">Preview</button>
              <button onClick={handlePublish} disabled={isPublishing || isLoadingGift} className="flex items-center gap-2 bg-gradient-to-r from-pink-500 to-rose-600 text-white px-8 py-3 rounded-full font-bold shadow-lg hover:scale-105 disabled:opacity-50 transition-all">
                {isPublishing ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> {publishStatus}</>
                ) : isEditing ? (
                  <><Check className="w-5 h-5" /> Save Changes</>
                ) : (formData.tier || "standard") === "free" ? (
                  <><Gift className="w-5 h-5" /> Publish Free Keepsake ($0)</>
                ) : formData.tier === "vip" ? (
                  <><Crown className="w-5 h-5 text-amber-200" /> Unlock Cinematic VIP ($24.99)</>
                ) : (
                  <><Sparkles className="w-5 h-5" /> Unlock Interactive 3D ($9.99)</>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

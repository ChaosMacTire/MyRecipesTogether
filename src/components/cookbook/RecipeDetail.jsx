import { X, Printer, Maximize2, Minimize2, Edit3, Save, Share2, Check, ChefHat, ChevronLeft, ChevronRight, ChevronDown, Play, Pause, RotateCcw, Star, ImagePlus } from 'lucide-react';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { supabase } from '@/api/supabaseClient';
import heic2any from 'heic2any';

const toTbsp = {
  'teaspoon': 1/3, 'teaspoons': 1/3, 'tsp': 1/3,
  'tablespoon': 1, 'tablespoons': 1, 'tbsp': 1, 'Tbsp': 1, 'T': 1,
  'cup': 16, 'cups': 16, 'c': 16, 'C': 16,
  'pint': 32, 'pints': 32, 'pt': 32,
  'quart': 64, 'quarts': 64, 'qt': 64,
  'gallon': 256, 'gallons': 256, 'gal': 256,
  'fluid ounce': 2, 'fluid ounces': 2, 'fl oz': 2, 'fl. oz': 2,
};

const fractionWords = {
  '½': 0.5, '⅓': 0.33, '⅔': 0.67, '¼': 0.25, '¾': 0.75,
  '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 0.17, '⅚': 0.83,
  '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

const formatFraction = (value) => {
  if (value === 0) return '0';
  const whole = Math.floor(value);
  const frac = value - whole;
  if (frac < 0.05) return whole.toString();
  if (Math.abs(frac - 0.125) < 0.03) return whole > 0 ? `${whole}⅛` : '⅛';
  if (Math.abs(frac - 0.25) < 0.03) return whole > 0 ? `${whole}¼` : '¼';
  if (Math.abs(frac - 0.33) < 0.03) return whole > 0 ? `${whole}⅓` : '⅓';
  if (Math.abs(frac - 0.375) < 0.03) return whole > 0 ? `${whole}⅜` : '⅜';
  if (Math.abs(frac - 0.5) < 0.03) return whole > 0 ? `${whole}½` : '½';
  if (Math.abs(frac - 0.625) < 0.03) return whole > 0 ? `${whole}⅝` : '⅝';
  if (Math.abs(frac - 0.67) < 0.03) return whole > 0 ? `${whole}⅔` : '⅔';
  if (Math.abs(frac - 0.75) < 0.03) return whole > 0 ? `${whole}¾` : '¾';
  if (Math.abs(frac - 0.875) < 0.03) return whole > 0 ? `${whole}⅞` : '⅞';
  if (value < 0.125) return 'a pinch';
  const eighths = Math.round(value * 8) / 8;
  const w = Math.floor(eighths);
  const f = eighths - w;
  if (f === 0) return w.toString();
  if (f === 0.125) return w > 0 ? `${w}⅛` : '⅛';
  if (f === 0.25) return w > 0 ? `${w}¼` : '¼';
  if (f === 0.375) return w > 0 ? `${w}⅜` : '⅜';
  if (f === 0.5) return w > 0 ? `${w}½` : '½';
  if (f === 0.625) return w > 0 ? `${w}⅝` : '⅝';
  if (f === 0.75) return w > 0 ? `${w}¾` : '¾';
  if (f === 0.875) return w > 0 ? `${w}⅞` : '⅞';
  return eighths.toFixed(1);
};

const formatMeasurement = (totalTbsp, ingredientName) => {
  const cups = totalTbsp / 16;
  if (cups >= 0.125) {
    const testCups = Math.round(cups * 8) / 8;
    if (Math.abs(cups - testCups) < 0.03) {
      if (Math.abs(cups - 0.125) < 0.03) {
        const tbsp = totalTbsp;
        if (Math.abs(tbsp - Math.round(tbsp)) < 0.03) {
          if (tbsp === 1) return `1 tablespoon ${ingredientName}`;
          return `${Math.round(tbsp)} tablespoons ${ingredientName}`;
        }
      }
      if (testCups < 1) return `${formatFraction(testCups)} cup ${ingredientName}`;
      return `${formatFraction(testCups)} cups ${ingredientName}`;
    }
  }
  if (totalTbsp >= 0.125) {
    const testTbsp = Math.round(totalTbsp * 8) / 8;
    if (Math.abs(totalTbsp - testTbsp) < 0.03) {
      if (Math.abs(totalTbsp - 0.125) < 0.03) {
        const tsp = totalTbsp * 3;
        if (Math.abs(tsp - 0.375) < 0.03) return `⅜ teaspoon ${ingredientName}`;
        return `${formatFraction(tsp)} teaspoon${tsp !== 1 ? 's' : ''} ${ingredientName}`;
      }
      if (testTbsp < 1) return `${formatFraction(testTbsp)} tablespoon ${ingredientName}`;
      if (testTbsp < 16) return `${formatFraction(testTbsp)} tablespoons ${ingredientName}`;
      const c = testTbsp / 16;
      return `${formatFraction(c)} cups ${ingredientName}`;
    }
  }
  const tsp = totalTbsp * 3;
  if (tsp < 0.125) return `a pinch ${ingredientName}`;
  if (tsp < 3) {
    const testTsp = Math.round(tsp * 8) / 8;
    if (Math.abs(tsp - testTsp) < 0.03) {
      if (testTsp < 1) return `${formatFraction(testTsp)} teaspoon ${ingredientName}`;
      return `${formatFraction(testTsp)} teaspoons ${ingredientName}`;
    }
  }
  if (cups >= 1) return `${formatFraction(cups)} cups ${ingredientName}`;
  if (totalTbsp >= 1) return `${formatFraction(totalTbsp)} tablespoons ${ingredientName}`;
  return `${formatFraction(tsp)} teaspoons ${ingredientName}`;
};

export default function RecipeDetail({ recipe, cookingMode, setCookingMode, onClose, onDelete, onUpdate, onBack }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [fontScale, setFontScale] = useState(1);
  const [shareCopied, setShareCopied] = useState(false);
  const [scale, setScale] = useState(1);
  const [cookStep, setCookStep] = useState(0);
  const [cookModeActive, setCookModeActive] = useState(false);
  const [timers, setTimers] = useState([]);
  const contentRef = useRef(null);
  const lastDistance = useRef(null);
  const { user, profile } = useAuth();
  const [recipeImage, setRecipeImage] = useState(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [imageLoadAttempts, setImageLoadAttempts] = useState(0);

  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [personalNotes, setPersonalNotes] = useState('');
  const [lastMade, setLastMade] = useState(null);
  const [showRatings, setShowRatings] = useState(false);
  const [dietaryTags, setDietaryTags] = useState([]);
  const [recipeCollections, setRecipeCollections] = useState([]);
  const [availableCollections, setAvailableCollections] = useState([]);

  const [editData, setEditData] = useState({
    title: recipe.title || '', category: recipe.category || 'entree',
    ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients.join('\n') : (recipe.ingredients || ''),
    instructions: Array.isArray(recipe.instructions) ? recipe.instructions.join('\n') : (recipe.instructions || ''),
    notes: recipe.notes || '',
  });
  const [saving, setSaving] = useState(false);

  const ingredients = isEditing ? editData.ingredients.split('\n').filter(l => l.trim()) : (Array.isArray(recipe.ingredients) ? recipe.ingredients : (recipe.ingredients || '').split('\n').filter(l => l.trim()));
  const instructions = isEditing ? editData.instructions.split('\n').filter(l => l.trim()) : (Array.isArray(recipe.instructions) ? recipe.instructions : (recipe.instructions || '').split('\n').filter(l => l.trim()));

  const categories = ['entree','side','dessert','breakfast','appetizer','drink','soup','salad','bread','sauce','snack','pasta','seafood','vegetarian','vegan','other'];
  const dietaryOptions = ['Gluten-Free','Dairy-Free','Keto','Low-Carb','Paleo','Vegan','Vegetarian','Pescatarian','Whole30','Nut-Free','Egg-Free','Soy-Free','Sugar-Free','High-Protein','Mediterranean'];

  // Scroll lock
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, []);
  
  // Load ratings, last_made, and image
  useEffect(() => { 
    if (user) { 
      loadUserRating(); 
      loadRecipeCollections(); 
      loadAvailableCollections(); 
      loadLastMade();
    } 
    if (recipe.dietary_tags) setDietaryTags(recipe.dietary_tags); 
    if (recipe.image_url) {
      console.log('📸 Recipe image URL from prop:', recipe.image_url);
      setRecipeImage(recipe.image_url);
      setImageError(null);
      setImageLoadAttempts(0);
    }
  }, [user, recipe.id, recipe.image_url]);

  // WAKE LOCK: Keep screen on during fullscreen
  useEffect(() => {
    let wakeLock = null;
    const requestWakeLock = async () => {
      if (isFullscreen && 'wakeLock' in navigator) {
        try {
          wakeLock = await navigator.wakeLock.request('screen');
        } catch (err) {
          // Silently fail – some browsers may not support it
        }
      }
    };
    requestWakeLock();
    return () => {
      if (wakeLock) {
        wakeLock.release().catch(() => {});
      }
    };
  }, [isFullscreen]);

  // Log image URL changes for debugging
  useEffect(() => {
    console.log('🖼️ Current recipeImage state:', recipeImage);
    console.log('🖼️ Image error state:', imageError);
  }, [recipeImage, imageError]);

  const handleImageError = (e) => {
    const errorMsg = `Image failed to load: ${recipeImage}`;
    console.error('❌ Image load error:', errorMsg);
    console.error('❌ Error event:', e);
    setImageError(errorMsg);
    setImageLoadAttempts(prev => prev + 1);
    
    // Try to reload with cache busting after first failure
    if (imageLoadAttempts === 0 && recipeImage) {
      console.log('🔄 Attempting to reload image with cache busting...');
      const cacheBustedUrl = recipeImage.includes('?') 
        ? `${recipeImage}&retry=${Date.now()}`
        : `${recipeImage}?t=${Date.now()}`;
      setRecipeImage(cacheBustedUrl);
    }
  };

  const handleImageLoad = () => {
    console.log('✅ Image loaded successfully:', recipeImage);
    setImageError(null);
    setImageLoadAttempts(0);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !user) return;
    setImageUploading(true);
    setImageError(null);
    try {
      console.log('📤 Uploading file:', file.name, file.type, file.size);
      
      let processedFile = file;
      let fileExt = file.name.split('.').pop().toLowerCase();
      const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
      if (!allowedExtensions.includes(fileExt)) {
        alert('Unsupported file format. Please use JPEG, PNG, WebP, or HEIC.');
        setImageUploading(false);
        return;
      }

      // Convert HEIC/HEIF to JPEG
      if (fileExt === 'heic' || fileExt === 'heif') {
        try {
          console.log('🔄 Converting HEIC to JPEG...');
          const blob = await heic2any({ blob: file, toType: 'image/jpeg' });
          processedFile = new File([blob], `${recipe.id}.jpg`, { type: 'image/jpeg' });
          fileExt = 'jpg';
          console.log('✅ HEIC conversion complete');
        } catch (convError) {
          console.error('❌ HEIC conversion failed:', convError);
          alert('Failed to convert HEIC image. Please use JPEG or PNG.');
          setImageUploading(false);
          return;
        }
      }

      const fileName = `${recipe.id}.${fileExt}`;
      console.log('📤 Uploading as:', fileName);
      
      const { error: uploadError } = await supabase.storage
        .from('recipe-images')
        .upload(fileName, processedFile, { cacheControl: '3600', upsert: true, contentType: processedFile.type });
      if (uploadError) {
        console.error('❌ Upload error:', uploadError);
        throw uploadError;
      }

      const publicUrl = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/recipe-images/${fileName}`;
      console.log('📸 Public URL:', publicUrl);
      
      // Add cache-busting parameter for display
      const displayUrl = `${publicUrl}?t=${Date.now()}`;
      
      const { error: updateError } = await supabase
        .from('recipes')
        .update({ image_url: publicUrl })
        .eq('id', recipe.id);
      
      if (updateError) {
        console.error('❌ Recipe update error:', updateError);
        throw updateError;
      }
      
      console.log('✅ Image uploaded and recipe updated successfully');
      setRecipeImage(displayUrl);
      setImageError(null);
    } catch (err) {
      console.error('❌ Image upload failed:', err);
      alert('Failed to upload image: ' + err.message);
    }
    setImageUploading(false);
  };

  const removeImage = async () => {
    if (!recipeImage || !user) return;
    try {
      // Extract the base filename (without cache-busting)
      const urlWithoutCache = recipeImage.split('?')[0];
      const urlParts = urlWithoutCache.split('/');
      const fileName = urlParts[urlParts.length - 1];
      console.log('🗑️ Removing image:', fileName);
      
      await supabase.storage.from('recipe-images').remove([fileName]);
      await supabase.from('recipes').update({ image_url: null }).eq('id', recipe.id);
      setRecipeImage(null);
      setImageError(null);
      console.log('✅ Image removed successfully');
    } catch (err) { 
      console.error('❌ Failed to remove image:', err);
      alert('Failed to remove image: ' + err.message); 
    }
  };

  const loadUserRating = async () => { 
    const { data, error } = await supabase
      .from('ratings')
      .select('rating, notes')
      .eq('recipe_id', recipe.id)
      .eq('user_id', user.id)
      .maybeSingle(); 
    if (data) { 
      setUserRating(data.rating || 0); 
      setPersonalNotes(data.notes || ''); 
    }
  };
  
  const loadLastMade = async () => {
    const { data, error } = await supabase
      .from('recipes')
      .select('last_made')
      .eq('id', recipe.id)
      .single();
    if (data) {
      setLastMade(data.last_made || null);
    }
  };
  
  const loadRecipeCollections = async () => { 
    const { data } = await supabase
      .from('recipe_collections')
      .select('collection_id')
      .eq('recipe_id', recipe.id); 
    setRecipeCollections(data?.map(rc => rc.collection_id) || []); 
  };
  
  const loadAvailableCollections = async () => { 
    const { data } = await supabase
      .from('collections')
      .select('*')
      .eq('user_id', user.id)
      .order('name'); 
    setAvailableCollections(data || []); 
  };
  
  const toggleCollection = async (collectionId) => { 
    if (recipeCollections.includes(collectionId)) { 
      await supabase.from('recipe_collections').delete().eq('recipe_id', recipe.id).eq('collection_id', collectionId); 
      setRecipeCollections(prev => prev.filter(id => id !== collectionId)); 
    } else { 
      await supabase.from('recipe_collections').insert({ recipe_id: recipe.id, collection_id: collectionId }); 
      setRecipeCollections(prev => [...prev, collectionId]); 
    } 
  };

  const saveRating = async (rating) => {
    setUserRating(rating);
    const ratingToSave = rating >= 1 && rating <= 5 ? rating : null;
    const { error } = await supabase.from('ratings').upsert(
      { 
        recipe_id: recipe.id, 
        user_id: user.id, 
        rating: ratingToSave, 
        notes: personalNotes, 
        updated_at: new Date().toISOString() 
      },
      { onConflict: 'recipe_id, user_id' }
    );
    if (error) console.error('Error saving rating:', error);
  };
  
  const saveNotes = async () => {
    const ratingToSave = userRating >= 1 && userRating <= 5 ? userRating : null;
    const { error } = await supabase.from('ratings').upsert(
      { 
        recipe_id: recipe.id, 
        user_id: user.id, 
        rating: ratingToSave, 
        notes: personalNotes, 
        updated_at: new Date().toISOString() 
      },
      { onConflict: 'recipe_id, user_id' }
    );
    if (error) console.error('Error saving notes:', error);
  };
  
  const markAsMade = async () => {
    const n = new Date().toISOString();
    setLastMade(n);
    
    try {
      const { error } = await supabase
        .from('recipes')
        .update({ last_made: n })
        .eq('id', recipe.id);
      
      if (error) throw error;
      
      await loadLastMade();
    } catch (error) {
      console.error('Error marking as made:', error);
      alert('Failed to update last made date: ' + error.message);
    }
  };
  
  const saveDietaryTags = async (tags) => { 
    setDietaryTags(tags); 
    await supabase.from('recipes').update({ dietary_tags: tags }).eq('id', recipe.id); 
  };
  
  const toggleDietaryTag = (tag) => { 
    const u = dietaryTags.includes(tag) ? dietaryTags.filter(t => t !== tag) : [...dietaryTags, tag]; 
    saveDietaryTags(u); 
  };

  useEffect(() => { const i=setInterval(()=>{setTimers(p=>p.map(t=>(t.running&&t.remaining>0?{...t,remaining:t.remaining-1}:t.running&&t.remaining<=0?{...t,running:false,remaining:0}:t)));},1000); return ()=>clearInterval(i); },[]);

  const extractTimers = (steps) => { const f=[]; steps.forEach((s,i)=>{const m=s.match(/(\d+)\s*(minute|min|hour|hr|second|sec)s?\s*$/i)||s.match(/for\s+(\d+)\s*(minute|min|hour|hr|second|sec)s?/i)||s.match(/(\d+)\s*(minute|min|hour|hr|second|sec)s?\s/i);if(m){let sec=parseInt(m[1]);const u=m[2].toLowerCase();if(u.startsWith('hour')||u.startsWith('hr'))sec*=3600;else if(u.startsWith('min'))sec*=60;f.push({stepIndex:i,totalSeconds:sec,remaining:sec,running:false});}});return f;};
  const startCookMode = () => { setCookStep(0); setCookModeActive(true); setTimers(extractTimers(instructions)); setCookingMode(true); handleFullscreen(); };
  const stopCookMode = () => { setCookModeActive(false); setCookStep(0); setTimers([]); setCookingMode(false); };
  const nextStep = () => { if(cookStep<instructions.length-1)setCookStep(p=>p+1); };
  const prevStep = () => { if(cookStep>0)setCookStep(p=>p-1); };
  const toggleTimer = (si) => { setTimers(p=>p.map(t=>t.stepIndex===si?{...t,running:!t.running}:t)); };
  const formatTime = (s) => { if(s>=3600){const h=Math.floor(s/3600);const m=Math.floor((s%3600)/60);return`${h}h ${m}m`;}if(s>=60){const m=Math.floor(s/60);const sec=s%60;return sec>0?`${m}:${sec.toString().padStart(2,'0')}`:`${m} min`;}return`${s}s`; };

  const scaleIngredient = (ing, factor) => {
    if (factor === 1) return ing;
    
    const match = ing.match(/^([\d\s\/½⅓⅔¼¾⅛⅜⅝⅞.]+)\s*(.*)/);
    if (!match) return ing;
    
    let quantityStr = match[1].trim();
    const rest = match[2];
    let quantity = 0;
    const parts = quantityStr.split(/\s+/);
    for (const part of parts) {
      if (fractionWords[part]) { quantity += fractionWords[part]; }
      else if (part.includes('/')) { const [num, den] = part.split('/'); quantity += parseInt(num) / parseInt(den); }
      else { quantity += parseFloat(part) || 0; }
    }
    if (quantity === 0) return ing;
    
    const restLower = rest.toLowerCase();
    
    if (restLower.startsWith('pound') || restLower.startsWith('lb')) {
      const scaledPounds = quantity * factor;
      const cleanName = rest.replace(/^(pounds?|lbs?)\s*/i, '').trim();
      if (scaledPounds < 1) {
        const ounces = scaledPounds * 16;
        return `${formatFraction(ounces)} ounces ${cleanName}`;
      }
      return `${formatFraction(scaledPounds)} pound${scaledPounds !== 1 ? 's' : ''} ${cleanName}`;
    }
    
    if (restLower.startsWith('ounce') || restLower.startsWith('oz')) {
      const scaledOunces = quantity * factor;
      const cleanName = rest.replace(/^(ounces?|oz)\s*/i, '').trim();
      if (scaledOunces >= 16) {
        const pounds = scaledOunces / 16;
        return `${formatFraction(pounds)} pound${pounds !== 1 ? 's' : ''} ${cleanName}`;
      }
      return `${formatFraction(scaledOunces)} ounce${scaledOunces !== 1 ? 's' : ''} ${cleanName}`;
    }
    
    let unit = null;
    let tbspPerUnit = 1;
    for (const [unitName, f] of Object.entries(toTbsp)) {
      if (restLower.startsWith(unitName)) { unit = unitName; tbspPerUnit = f; break; }
    }
    
    if (!unit) { const scaled = quantity * factor; return `${formatFraction(scaled)} ${rest}`; }
    
    const totalTbsp = quantity * tbspPerUnit * factor;
    const cleanName = rest.replace(new RegExp('^' + unit + 's?\\s*', 'i'), '').trim();
    return formatMeasurement(totalTbsp, cleanName);
  };

  const displayIngredients = ingredients.map(ing => scaleIngredient(ing, scale));

  const handleShareRecipe = () => {
    const baseUrl = 'https://myrecipestogether.vercel.app';
    const shareUrl = `${baseUrl}/shared-recipe?recipe=${recipe.id}&user=${user?.id}`;
    if (navigator.share) {
      navigator.share({ title: recipe.title, text: `Check out this recipe: ${recipe.title}`, url: shareUrl });
    } else {
      navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };

  const handleTouchMove = useCallback((e) => { if(!isFullscreen||e.touches.length<2){lastDistance.current=null;return;} e.preventDefault(); const t1=e.touches[0],t2=e.touches[1]; const d=Math.hypot(t2.clientX-t1.clientX,t2.clientY-t1.clientY); if(lastDistance.current!==null)setFontScale(p=>Math.max(.6,Math.min(2.5,p+(d-lastDistance.current)*.005))); lastDistance.current=d; },[isFullscreen]);
  const handleTouchEnd = useCallback(() => { lastDistance.current = null; }, []);

  useEffect(() => { const el=contentRef.current; if(!el)return; el.addEventListener('touchmove',handleTouchMove,{passive:false}); el.addEventListener('touchend',handleTouchEnd); return()=>{el.removeEventListener('touchmove',handleTouchMove);el.removeEventListener('touchend',handleTouchEnd);}; },[handleTouchMove,handleTouchEnd]);
  useEffect(() => { if(!isFullscreen)setFontScale(1); },[isFullscreen]);
  useEffect(() => { const h=()=>{const fs=document.fullscreenElement||document.webkitFullscreenElement;setIsFullscreen(!!fs);if(!fs){setCookingMode(false);if(screen.orientation?.unlock)screen.orientation.unlock();}};document.addEventListener('fullscreenchange',h);document.addEventListener('webkitfullscreenchange',h);return()=>{document.removeEventListener('fullscreenchange',h);document.removeEventListener('webkitfullscreenchange',h);};},[setCookingMode]);

  const fontSize = useMemo(() => {const sv=fontScale;if(!isFullscreen)return{base:'text-base',heading:'text-lg',title:'text-2xl',spacing:'space-y-1'};const ti=ingredients.length+instructions.length,mi=Math.max(...ingredients.map(i=>i.length),0),mii=Math.max(...instructions.map(i=>i.length),0);let bs,hs,ts;if(ti>25||mi>60||mii>100){bs=11;hs=14;ts=18;}else if(ti>18){bs=12;hs=14;ts=20;}else if(ti>12){bs=13;hs=16;ts=20;}else{bs=14;hs=16;ts=24;}bs=Math.round(bs*sv);hs=Math.round(hs*sv);ts=Math.round(ts*sv);return{base:`text-[${bs}px] leading-tight`,heading:`text-[${hs}px]`,title:`text-[${ts}px]`,spacing:ti>25?'space-y-0':'space-y-0.5'};},[isFullscreen,ingredients,instructions,fontScale]);

  const handlePrint = () => {const si=displayIngredients;const pw=window.open('','_blank','width=700,height=900');pw.document.write(`<html><head><title>${recipe.title||'Recipe'}</title><style>body{font-family:Georgia,serif;max-width:600px;margin:40px auto;padding:0 20px;color:#333}h1{font-size:24px;border-bottom:2px solid #dc2626;padding-bottom:10px}h2{font-size:16px;color:#dc2626;margin-top:20px}ul,ol{padding-left:20px}li{margin-bottom:6px;line-height:1.5}.category{display:inline-block;background:#dbeafe;color:#1e40af;padding:2px 10px;border-radius:4px;font-size:12px;margin-bottom:15px}.notes{background:#fef9c3;padding:12px;border-radius:8px;margin-top:15px;font-style:italic}.scale-note{font-size:12px;color:#666;margin-bottom:10px}@media print{body{margin:0}}</style></head><body><h1>${recipe.title||'Untitled Recipe'}</h1><span class="category">${recipe.category}</span>${recipeImage?`<img src="${recipeImage}" style="max-width:100%;border-radius:8px;margin-bottom:15px"/>`:''}${scale!==1?`<p class="scale-note">Scaled ${scale}×</p>`:''}${si.length>0?`<h2>Ingredients</h2><ul>${si.map(i=>`<li>${i}</li>`).join('')}</ul>`:''}${instructions.length>0?`<h2>Instructions</h2><ol>${instructions.map(s=>`<li>${s}</li>`).join('')}</ol>`:''}${recipe.notes?`<div class="notes"><strong>Notes:</strong> ${recipe.notes}</div>`:''}<script>window.onload=function(){window.print()}</script></body></html>`);pw.document.close();};

  const forceLandscape = async () => {if(screen.orientation?.lock){try{await screen.orientation.lock('landscape');return;}catch{}}const s=document.createElement('style');s.id='force-landscape';s.textContent=`@media (orientation: portrait) { html.force-landscape body { transform: rotate(90deg); transform-origin: left top; width: 100vh; height: 100vw; overflow-x: hidden; position: absolute; top: 0; left: 100%; } }`;document.head.appendChild(s);document.documentElement.classList.add('force-landscape');};
  const removeForceLandscape = () => {const s=document.getElementById('force-landscape');if(s)s.remove();document.documentElement.classList.remove('force-landscape');};
  const handleFullscreen = async () => {if(!isFullscreen){const el=document.documentElement;if(el.requestFullscreen)await el.requestFullscreen();else if(el.webkitRequestFullscreen)await el.webkitRequestFullscreen();await forceLandscape();setCookingMode(true);}else{await exitFullscreen();}};
  const exitFullscreen = async () => {setCookingMode(false);removeForceLandscape();if(screen.orientation?.unlock)screen.orientation.unlock();if(document.exitFullscreen)await document.exitFullscreen();else if(document.webkitExitFullscreen)await document.webkitExitFullscreen();};
  const handleSaveEdit = async () => {if(!editData.title.trim())return;setSaving(true);try{const u={title:editData.title.trim(),category:editData.category,ingredients:editData.ingredients.split('\n').filter(l=>l.trim()),instructions:editData.instructions.split('\n').filter(l=>l.trim()),notes:editData.notes.trim()};onUpdate?.(u);}catch(e){alert('Failed to save: '+e.message);}setSaving(false);};

  const scaleIndicator = fontScale !== 1 ? `${Math.round(fontScale * 100)}%` : null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" style={isFullscreen?{padding:0,backgroundColor:'white'}:{padding:'1rem'}}>
      <div className={`bg-white w-full flex flex-col ${isFullscreen?'max-w-full h-[100dvh] rounded-none overflow-hidden relative':'max-w-2xl max-h-[90vh] rounded-lg'}`}>
        {isFullscreen && !cookModeActive && (<>
          {scaleIndicator && <div className="fixed top-3 left-3 z-[100] bg-black/40 text-white text-xs px-2 py-1 rounded-full shadow-lg">{scaleIndicator}</div>}
          <div className="fixed top-3 right-3 z-[100] flex gap-2">
            {fontScale!==1&&<button onClick={()=>setFontScale(1)} className="bg-black/40 hover:bg-black/60 text-white text-xs px-2 py-1 rounded-full shadow-lg transition-colors">Reset</button>}
            <button onClick={handlePrint} className="bg-black/40 hover:bg-black/60 text-white rounded-full p-2 shadow-lg transition-colors" title="Print"><Printer size={18}/></button>
            <button onClick={exitFullscreen} className="bg-red-500/80 hover:bg-red-600 text-white rounded-full p-2 shadow-lg transition-colors" title="Exit Fullscreen"><X size={18}/></button>
          </div>
        </>)}
        {cookModeActive && isFullscreen && (
          <div className="fixed inset-0 bg-white z-[200] flex flex-col">
            <div className="bg-red-600 text-white px-4 py-3 flex items-center justify-between flex-shrink-0"><div className="flex items-center gap-2"><ChefHat size={20}/><span className="font-bold text-lg">{recipe.title}</span><span className="text-white/70 text-sm">Step {cookStep+1} of {instructions.length}</span></div><button onClick={stopCookMode} className="bg-red-700 hover:bg-red-800 rounded-full p-2"><X size={20}/></button></div>
            <div className="h-1 bg-red-200 flex-shrink-0"><div className="h-full bg-red-600 transition-all duration-300" style={{width:`${((cookStep+1)/instructions.length)*100}%`}}/></div>
            <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto"><div className="max-w-2xl w-full text-center"><div className="text-8xl font-bold text-red-100 mb-4">{cookStep+1}</div><p className="text-2xl md:text-3xl font-medium text-gray-800 leading-relaxed">{instructions[cookStep]}</p>
            {timers.filter(t=>t.stepIndex===cookStep).map((timer,i)=>(<div key={i} className="mt-6 flex items-center justify-center gap-4"><div className={`text-4xl font-mono font-bold ${timer.remaining>0?'text-red-600':'text-green-600'}`}>{timer.remaining>0?formatTime(timer.remaining):'Done!'}</div><div className="flex gap-2"><button onClick={()=>toggleTimer(cookStep)} className={`p-3 rounded-full ${timer.running?'bg-red-100 text-red-600':'bg-green-100 text-green-600'} hover:opacity-80`}>{timer.running?<Pause size={24}/>:<Play size={24}/>}</button><button onClick={()=>setTimers(prev=>prev.map(t=>t.stepIndex===cookStep?{...t,remaining:t.totalSeconds,running:false}:t))} className="p-3 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"><RotateCcw size={24}/></button></div></div>))}</div></div>
            <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-t flex-shrink-0"><button onClick={prevStep} disabled={cookStep===0} className="flex items-center gap-2 px-4 py-3 bg-white border rounded-lg disabled:opacity-30 hover:bg-gray-50"><ChevronLeft size={20}/>Previous</button><div className="flex gap-1">{instructions.map((_,i)=><button key={i} onClick={()=>setCookStep(i)} className={`w-2.5 h-2.5 rounded-full transition-colors ${i===cookStep?'bg-red-600':i<cookStep?'bg-red-300':'bg-gray-300'}`}/>)}</div>{cookStep<instructions.length-1?<button onClick={nextStep} className="flex items-center gap-2 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700">Next<ChevronRight size={20}/></button>:<button onClick={stopCookMode} className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700"><Check size={20}/>Done!</button>}</div>
          </div>
        )}
        <div className={`border-b flex-shrink-0 bg-white ${isFullscreen?'px-4 py-2':'p-6 pb-3'}`}>
          <div className="flex justify-between items-start">
            <div className="min-w-0 flex-1">
              {isEditing ? (
                <input type="text" value={editData.title} onChange={(e)=>setEditData({...editData,title:e.target.value})} className="w-full text-2xl font-bold border-b-2 border-red-300 px-2 py-1 outline-none focus:border-red-500" placeholder="Recipe Title"/>
              ) : (
                <h2 className={`${fontSize.title} font-bold break-words`} style={{ overflowWrap: 'break-word', wordBreak: 'normal' }}>{recipe.title}</h2>
              )}
              <span className="bg-red-100 text-red-800 text-xs px-2 py-0.5 rounded inline-block mt-1">{recipe.category}</span>
            </div>
            {!isFullscreen && (
              <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded flex-shrink-0 ml-2"><X className="text-gray-500" size={18}/></button>
            )}
          </div>
          {!isFullscreen&&(
            <div className="flex items-center justify-end gap-1 mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              {isEditing?(<>
                <button onClick={handleSaveEdit} disabled={saving} className="p-1.5 hover:bg-green-100 rounded text-green-600" title="Save"><Save size={18}/></button>
                <button onClick={()=>setIsEditing(false)} className="p-1.5 hover:bg-gray-100 rounded text-gray-500" title="Cancel"><X size={18}/></button>
              </>):(<>
                <button onClick={()=>setIsEditing(true)} className="p-1.5 hover:bg-gray-100 rounded" title="Edit"><Edit3 className="text-gray-500" size={18}/></button>
                <button onClick={startCookMode} className="p-1.5 hover:bg-orange-100 rounded" title="Cook Mode"><ChefHat className="text-orange-500" size={18}/></button>
                <button onClick={handleFullscreen} className="p-1.5 hover:bg-gray-100 rounded" title="Fullscreen"><Maximize2 className="text-gray-500" size={18}/></button>
                <button onClick={handlePrint} className="p-1.5 hover:bg-gray-100 rounded" title="Print"><Printer className="text-gray-500" size={18}/></button>
                <button onClick={handleShareRecipe} className="p-1.5 hover:bg-gray-100 rounded" title="Share Recipe">{shareCopied?<Check className="text-green-500" size={18}/>:<Share2 className="text-gray-500" size={18}/>}</button>
                {onBack&&<button onClick={()=>{onClose();onBack();}} className="p-1.5 hover:bg-gray-100 rounded" title="Back to Meal Planner"><ChevronLeft className="text-gray-500" size={18}/></button>}
              </>)}
            </div>
          )}
        </div>
        {!isFullscreen&&!isEditing&&(<div className="px-6 py-2 border-b flex-shrink-0"><label className="flex items-center cursor-pointer"><input type="checkbox" checked={cookingMode} onChange={(e)=>setCookingMode(e.target.checked)} className="w-4 h-4"/><span className="ml-2 text-sm">🍳 Cooking Mode</span></label></div>)}
        {!isEditing&&(<div className="px-6 py-2 border-b flex-shrink-0 bg-gray-50"><div className="flex items-center gap-3"><span className="text-xs text-gray-500 font-medium">Scale:</span><div className="flex gap-1">{[0.5,1,2,3].map(s=><button key={s} onClick={()=>setScale(s)} className={`px-2 py-1 rounded text-xs font-medium transition-colors ${scale===s?'bg-red-600 text-white':'bg-white text-gray-600 border border-gray-300 hover:bg-gray-100'}`}>{s===0.5?'½×':`${s}×`}</button>)}</div></div></div>)}
        <div ref={contentRef} className={`flex-1 flex flex-col ${isFullscreen?'overflow-hidden':'overflow-y-auto'}`}>
          {isEditing?(<div className="p-4 space-y-4"><div><label className="block text-sm font-medium text-gray-700 mb-1">Category</label><select value={editData.category} onChange={(e)=>setEditData({...editData,category:e.target.value})} className="w-full px-3 py-2 border rounded-lg text-sm">{categories.map(cat=><option key={cat} value={cat}>{cat.charAt(0).toUpperCase()+cat.slice(1)}</option>)}</select></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Ingredients</label><textarea value={editData.ingredients} onChange={(e)=>setEditData({...editData,ingredients:e.target.value})} className="w-full bg-gray-50 rounded-lg p-3 text-sm border resize-none outline-none focus:ring-2 focus:ring-red-300 h-40" placeholder="One ingredient per line"/></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label><textarea value={editData.instructions} onChange={(e)=>setEditData({...editData,instructions:e.target.value})} className="w-full bg-gray-50 rounded-lg p-3 text-sm border resize-none outline-none focus:ring-2 focus:ring-red-300 h-48" placeholder="One step per line"/></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Notes</label><textarea value={editData.notes} onChange={(e)=>setEditData({...editData,notes:e.target.value})} className="w-full bg-yellow-50 rounded-lg p-3 text-sm border resize-none outline-none focus:ring-2 focus:ring-red-300 h-24" placeholder="Notes (optional)"/></div></div>):(
            <>
              <div className="px-3 pb-2">
                {recipeImage ? (
                  <div className="relative">
                    <img 
                      src={recipeImage} 
                      alt={recipe.title} 
                      className="w-full h-48 object-cover rounded-lg mb-2"
                      onError={handleImageError}
                      onLoad={handleImageLoad}
                    />
                    {imageError && (
                      <div className="absolute bottom-2 left-2 bg-red-600 text-white text-xs px-2 py-1 rounded opacity-90">
                        ⚠️ Image failed to load
                      </div>
                    )}
                    <button 
                      onClick={removeImage} 
                      className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black/70"
                      title="Remove image"
                    >
                      <X size={14}/>
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer block border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-4 text-center hover:border-red-300 dark:hover:border-red-500 transition-colors">
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden"/>
                    {imageUploading ? 'Uploading...' : '📷 Add Recipe Photo'}
                  </label>
                )}
              </div>
              <div className={`flex gap-3 flex-1 ${isFullscreen?'min-h-0 overflow-hidden':'flex-col md:flex-row'} p-3`}>
                <div className={`${isFullscreen?'w-2/5 flex flex-col min-h-0':'md:w-2/5 flex-shrink-0'}`}>
                  <h3 className={`${fontSize.heading} font-semibold mb-1 flex-shrink-0`}>Ingredients</h3>
                  <div className="bg-gray-50 rounded-lg p-2 flex-1 overflow-y-auto min-h-0">
                    <ul className={`list-disc list-inside ${fontSize.base} ${fontSize.spacing}`}>{displayIngredients.map((ing,idx)=><li key={idx}>{ing}</li>)}</ul>
                  </div>
                </div>
                <div className={`${isFullscreen?'w-3/5 flex flex-col min-h-0':'md:w-3/5'}`}>
                  <h3 className={`${fontSize.heading} font-semibold mb-1 flex-shrink-0`}>Instructions</h3>
                  <div className="bg-gray-50 rounded-lg p-2 flex-1 overflow-y-auto min-h-0">
                    <ol className={`list-decimal list-inside ${fontSize.base} ${fontSize.spacing}`}>{instructions.map((step,idx)=><li key={idx}>{step}</li>)}</ol>
                  </div>
                </div>
              </div>
              {recipe.notes && (
                <div className="px-3 pb-2 flex-shrink-0 mt-2">
                  <h3 className={`${fontSize.heading} font-semibold mb-1`}>Notes</h3>
                  <div className="bg-yellow-50 rounded-lg p-3">
                    <p className={`whitespace-pre-wrap ${fontSize.base}`}>{recipe.notes}</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        {!isFullscreen&&!isEditing&&(<div className="border-t"><button onClick={()=>setShowRatings(!showRatings)} className="w-full flex items-center justify-between px-6 py-3 hover:bg-gray-50 transition-colors"><div className="flex items-center gap-2"><span className="text-sm font-medium text-gray-700">
            {userRating > 0 ? (
              <span className="flex items-center gap-1"><Star className="text-yellow-400 fill-yellow-400" size={16}/>Rated {userRating}/5</span>
            ) : lastMade ? (
              <span className="flex items-center gap-1"><Check size={16} className="text-green-500"/>Last made: {new Date(lastMade).toLocaleDateString()}</span>
            ) : personalNotes ? (
              <span className="flex items-center gap-1">📝 Notes saved</span>
            ) : (
              '⭐ Rate & Add Notes'
            )}
          </span></div><ChevronDown size={18} className={`text-gray-400 transition-transform duration-200 ${showRatings?'rotate-180':''}`}/></button>
        {showRatings&&(<div className="px-6 pb-4 space-y-4">
          <div><h3 className="text-sm font-medium text-gray-700 mb-2">Your Rating</h3><div className="flex items-center gap-1">{[1,2,3,4,5].map(star=><button key={star} onClick={()=>saveRating(star)} onMouseEnter={()=>setHoverRating(star)} onMouseLeave={()=>setHoverRating(0)} className="p-0.5 transition-colors"><Star size={28} className={`${star<=(hoverRating||userRating)?'text-yellow-400 fill-yellow-400':'text-gray-300'}`}/></button>)}{userRating>0&&<button onClick={()=>saveRating(0)} className="text-xs text-gray-400 hover:text-red-500 ml-2" title="Clear rating">Clear</button>}</div></div>
          <div>
            <button onClick={markAsMade} className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1">
              <Check size={16}/>
              {lastMade ? `Last made: ${new Date(lastMade).toLocaleDateString()} (click to update)` : 'Mark as made today'}
            </button>
          </div>
          <div><h3 className="text-sm font-medium text-gray-700 mb-1">Personal Notes</h3><textarea value={personalNotes} onChange={(e)=>setPersonalNotes(e.target.value)} className="w-full bg-yellow-50 rounded-lg p-3 text-sm border resize-none outline-none focus:ring-2 focus:ring-red-300 h-20" placeholder="Private notes..."/><button onClick={saveNotes} className="mt-2 text-xs bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700">Save Notes</button></div>
          <div><h3 className="text-sm font-medium text-gray-700 mb-2">Dietary Tags</h3><div className="flex flex-wrap gap-1.5">{dietaryOptions.map(tag=><button key={tag} onClick={()=>toggleDietaryTag(tag)} className={`px-2 py-1 rounded-full text-xs transition-colors ${dietaryTags.includes(tag)?'bg-green-100 text-green-700 border border-green-300':'bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200'}`}>{tag}</button>)}</div></div>
          <div><h3 className="text-sm font-medium text-gray-700 mb-2">Collections</h3>{availableCollections.length===0?<p className="text-xs text-gray-400">No collections yet. Create one from the Collections menu.</p>:<div className="flex flex-wrap gap-1.5">{availableCollections.map(col=><button key={col.id} onClick={()=>toggleCollection(col.id)} className={`px-2 py-1 rounded-full text-xs transition-colors ${recipeCollections.includes(col.id)?'bg-blue-100 text-blue-700 border border-blue-300':'bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200'}`}>📁 {col.name}</button>)}</div>}</div>
        </div>)}</div>)}
        {!isFullscreen&&!isEditing&&(<div className="p-4 pt-0 flex-shrink-0"><button onClick={onDelete} className="w-full bg-red-100 text-red-700 py-2 rounded-lg hover:bg-red-200 text-sm">Delete Recipe</button></div>)}
      </div>
    </div>
  );
}
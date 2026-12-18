import { useState, useEffect, useRef } from 'react';
import {
  extractRecipeFromUrl,
  extractRecipeFromText,
  extractRecipeFromImage,
  extractRecipeFromImageUrl,
} from '@/api/googleAiClient';
import { X, Plus, Link, Image, Loader, FileText, Check, AlertCircle, Upload, Save, ChevronLeft, ChevronRight, Eye, Edit3, Printer, ArrowLeft } from 'lucide-react';
import mammoth from 'mammoth';

export default function AddRecipeModal({ categories, onClose, onSaved, onCreateRecipe }) {
  const [addMethod, setAddMethod] = useState('manual');
  const [loading, setLoading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [imageFileKey, setImageFileKey] = useState(0);
  const [imageUrl, setImageUrl] = useState('');
  const [imageMethod, setImageMethod] = useState('upload');
  const [deviceFiles, setDeviceFiles] = useState([]);
  const [newRecipe, setNewRecipe] = useState({
    title: '',
    category: 'entree',
    ingredients: '',
    instructions: '',
    notes: '',
  });

useEffect(() => {
  const originalOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  return () => {
    document.body.style.overflow = originalOverflow;
  };
}, []);

  // Batch processing state
  const [batchMode, setBatchMode] = useState(false);
  const [batchResults, setBatchResults] = useState([]);
  const [batchIndex, setBatchIndex] = useState(-1);
  const [batchErrors, setBatchErrors] = useState([]);
  const [batchSource, setBatchSource] = useState('files');
  
  // Preview state
  const [previewIndex, setPreviewIndex] = useState(0);
  const [showPreview, setShowPreview] = useState(false);

  // Edit popup state
  const [showEditPopup, setShowEditPopup] = useState(false);
  const [editingIndex, setEditingIndex] = useState(-1);
  const [editRecipe, setEditRecipe] = useState({
    title: '',
    category: 'entree',
    ingredients: '',
    instructions: '',
    notes: '',
  });
  const printRef = useRef(null);

  const formatLines = (text) =>
    text.split('\n').filter((line) => line.trim()).map((line) => line.trim());

  const normalizeCategory = (cat) => {
    if (!cat) return 'other';
    const lower = cat.toLowerCase().trim();
    const valid = [
      'entree', 'side', 'dessert', 'breakfast', 'appetizer', 'drink',
      'soup', 'salad', 'bread', 'sauce', 'snack', 'pasta', 'seafood',
      'vegetarian', 'vegan', 'other',
    ];
    return valid.includes(lower) ? lower : 'other';
  };

const handleSave = async () => {
  if (!newRecipe.title.trim()) return;
  const recipeData = {
    title: newRecipe.title,
    category: newRecipe.category,
    ingredients: Array.isArray(newRecipe.ingredients)
      ? newRecipe.ingredients
      : formatLines(newRecipe.ingredients),
    instructions: Array.isArray(newRecipe.instructions)
      ? newRecipe.instructions
      : formatLines(newRecipe.instructions),
    notes: newRecipe.notes || '',
  };
  
  if (onCreateRecipe) {
    await onCreateRecipe(recipeData);
  } else {
    // Fallback for when onCreateRecipe isn't passed (batch mode)
    const { supabase } = await import('@/api/supabaseClient');
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from('recipes').insert({
      user_id: user.id,
      ...recipeData
    });
  }
  onSaved();
};

  const readFileText = async (file) => {
    if (file.name.endsWith('.docx')) {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return result.value;
    }
    return await file.text();
  };

  const startBatchProcessing = async () => {
    if (deviceFiles.length === 0) return;
    
    setBatchSource('files');
    setBatchMode(true);
    setBatchResults([]);
    setBatchErrors([]);
    setLoading(true);

    const files = [...deviceFiles];
    
    for (let i = 0; i < files.length; i++) {
      setBatchIndex(i);
      const file = files[i];
      
      try {
        const textContent = await readFileText(file);
        
        // Log what was extracted for debugging
        console.log(`File: ${file.name}, extracted ${textContent.length} chars`);
        console.log('First 200 chars:', textContent.substring(0, 200));

        if (!textContent.trim()) {
          setBatchErrors(prev => [...prev, { file: file.name, error: 'No readable text found' }]);
          continue;
        }

        const readableChars = textContent.replace(/[^\x20-\x7E\s\n\r\t]/g, '').length;
        if (textContent.length > 0 && readableChars / textContent.length < 0.3) {
          setBatchErrors(prev => [...prev, { file: file.name, error: 'Unsupported format' }]);
          continue;
        }

        const result = await extractRecipeFromText(textContent);
        setBatchResults(prev => [...prev, { ...result, fileName: file.name, approved: false }]);
      } catch (error) {
        setBatchErrors(prev => [...prev, { file: file.name, error: error.message }]);
      }
    }
    
    setLoading(false);
  };

  const startBatchImageProcessing = async () => {
    if (imageFiles.length === 0) return;
    
    setBatchSource('images');
    setBatchMode(true);
    setBatchResults([]);
    setBatchErrors([]);
    setLoading(true);

    for (let i = 0; i < imageFiles.length; i++) {
      setBatchIndex(i);
      const file = imageFiles[i];
      
      try {
        const result = await extractRecipeFromImage(file);
        setBatchResults(prev => [...prev, { ...result, fileName: file.name, approved: false }]);
      } catch (error) {
        setBatchErrors(prev => [...prev, { file: file.name, error: error.message }]);
      }
    }
    
    setLoading(false);
    setImageFiles([]);
    setImageFileKey((k) => k + 1);
  };

  const toggleApproval = (index) => {
    setBatchResults(prev => prev.map((r, i) => 
      i === index ? { ...r, approved: !r.approved } : r
    ));
  };

  const toggleApprovalInPreview = () => {
    toggleApproval(previewIndex);
  };

  const openEditPopup = (index) => {
    const recipe = batchResults[index];
    setEditingIndex(index);
    setEditRecipe({
      title: recipe.title || '',
      category: normalizeCategory(recipe.category),
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients.join('\n') : (recipe.ingredients || ''),
      instructions: Array.isArray(recipe.instructions) ? recipe.instructions.join('\n') : (recipe.instructions || ''),
      notes: recipe.notes || '',
    });
    setShowEditPopup(true);
  };

  const saveEdit = () => {
    if (!editRecipe.title.trim()) return;
    setBatchResults(prev => prev.map((r, i) => {
      if (i === editingIndex) {
        return {
          ...r,
          title: editRecipe.title,
          category: editRecipe.category,
          ingredients: formatLines(editRecipe.ingredients),
          instructions: formatLines(editRecipe.instructions),
          notes: editRecipe.notes,
        };
      }
      return r;
    }));
    setShowEditPopup(false);
    setEditingIndex(-1);
  };

const SHARED_COOKBOOK_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
const SHARED_USER_IDS = ['ed81aa94-31ab-4622-914f-aaff8aa3303a', 'd9800118-25b7-4eb8-b3a7-86e55b9bbd87'];

const saveApprovedRecipes = async () => {
  const approved = batchResults.filter(r => r.approved);
  if (approved.length === 0) {
    alert('No recipes approved for saving.');
    return;
  }
  
  setLoading(true);
  let saved = 0;
  let failed = 0;
  
  // Get user's cookbook_id from profile
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profileData } = await supabase
    .from('profiles')
    .select('cookbook_id')
    .eq('id', user.id)
    .single();
  
  for (const recipe of approved) {
    try {
      const { error } = await supabase.from('recipes').insert({
        user_id: user.id,
        title: recipe.title || 'Untitled',
        category: normalizeCategory(recipe.category),
        ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : formatLines(recipe.ingredients || ''),
        instructions: Array.isArray(recipe.instructions) ? recipe.instructions : formatLines(recipe.instructions || ''),
        notes: recipe.notes || '',
        cookbook_id: profileData?.cookbook_id || null,
      });
      if (error) throw error;
      saved++;
    } catch {
      failed++;
    }
  }
  
  setLoading(false);
  alert(`Saved ${saved} recipes${failed > 0 ? `, ${failed} failed` : ''}!`);
  setBatchMode(false);
  setShowPreview(false);
  setBatchResults([]);
  setDeviceFiles([]);
  setImageFiles([]);
  onSaved();
};

  const printRecipe = (recipe) => {
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : (recipe.ingredients || '').split('\n').filter(l => l.trim());
    const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : (recipe.instructions || '').split('\n').filter(l => l.trim());
    
    const printWindow = window.open('', '_blank', 'width=700,height=900');
    printWindow.document.write(`
      <html>
        <head>
          <title>${recipe.title || 'Recipe'}</title>
          <style>
            body { font-family: Georgia, serif; max-width: 600px; margin: 40px auto; padding: 0 20px; color: #333; }
            h1 { font-size: 24px; border-bottom: 2px solid #dc2626; padding-bottom: 10px; }
            h2 { font-size: 16px; color: #dc2626; margin-top: 20px; }
            ul, ol { padding-left: 20px; }
            li { margin-bottom: 6px; line-height: 1.5; }
            .category { display: inline-block; background: #dbeafe; color: #1e40af; padding: 2px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 15px; }
            .notes { background: #fef9c3; padding: 12px; border-radius: 8px; margin-top: 15px; font-style: italic; }
            @media print { body { margin: 0; } }
          </style>
        </head>
        <body>
          <h1>${recipe.title || 'Untitled Recipe'}</h1>
          <span class="category">${normalizeCategory(recipe.category)}</span>
          ${ingredients.length > 0 ? `<h2>Ingredients</h2><ul>${ingredients.map(i => `<li>${i}</li>`).join('')}</ul>` : ''}
          ${instructions.length > 0 ? `<h2>Instructions</h2><ol>${instructions.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}
          ${recipe.notes ? `<div class="notes"><strong>Notes:</strong> ${recipe.notes}</div>` : ''}
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const openPreview = (index) => {
    setPreviewIndex(index);
    setShowPreview(true);
  };

  const nextPreview = () => {
    setPreviewIndex(prev => Math.min(prev + 1, batchResults.length - 1));
  };

  const prevPreview = () => {
    setPreviewIndex(prev => Math.max(prev - 1, 0));
  };

  const parseRecipeFromURL = async () => {
    if (!urlInput.trim()) return;
    setLoading(true);
    setNewRecipe({ title: '', category: 'entree', ingredients: '', instructions: '', notes: '' });
    try {
      const result = await extractRecipeFromUrl(urlInput);
      setNewRecipe({
        title: result.title || '',
        category: normalizeCategory(result.category),
        ingredients: result.ingredients || [],
        instructions: result.instructions || [],
        notes: result.notes || '',
      });
      setAddMethod('manual');
      setUrlInput('');
    } catch (error) {
      alert('Failed to parse recipe from URL: ' + error.message);
    }
    setLoading(false);
  };

  const parseRecipeFromFile = async () => {
    if (deviceFiles.length === 0) return;
    setNewRecipe({ title: '', category: 'entree', ingredients: '', instructions: '', notes: '' });
    setBatchResults([]);
    setBatchErrors([]);
    startBatchProcessing();
  };

  const parseRecipeFromImage = async () => {
    if (imageMethod === 'upload' && imageFiles.length === 0) return;
    if (imageMethod === 'url' && !imageUrl.trim()) return;

    if (imageMethod === 'upload' && imageFiles.length > 1) {
      startBatchImageProcessing();
      return;
    }

    setLoading(true);
    setNewRecipe({ title: '', category: 'entree', ingredients: '', instructions: '', notes: '' });
    try {
      let result;
      if (imageMethod === 'upload' && imageFiles[0]) {
        result = await extractRecipeFromImage(imageFiles[0]);
      } else if (imageMethod === 'url' && imageUrl.trim()) {
        result = await extractRecipeFromImageUrl(imageUrl);
      }
      setNewRecipe({
        title: result.title || '',
        category: normalizeCategory(result.category),
        ingredients: result.ingredients || [],
        instructions: result.instructions || [],
        notes: result.notes || '',
      });
      setAddMethod('manual');
      setImageFiles([]);
      setImageFileKey((k) => k + 1);
      setImageUrl('');
    } catch (error) {
      alert('Failed to parse recipe from image: ' + error.message);
    }
    setLoading(false);
  };

  const RecipePreviewCard = ({ recipe, index, total }) => {
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : (recipe.ingredients || '').split('\n').filter(l => l.trim());
    const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : (recipe.instructions || '').split('\n').filter(l => l.trim());

    return (
      <div className="bg-white border-2 border-gray-200 rounded-xl overflow-hidden">
        <div className="bg-gray-50 px-4 py-3 border-b flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={prevPreview} disabled={index === 0}
              className="p-1 rounded hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronLeft size={20} />
            </button>
            <span className="text-sm font-medium text-gray-600">{index + 1} of {total}</span>
            <button onClick={nextPreview} disabled={index === total - 1}
              className="p-1 rounded hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed">
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => printRecipe(recipe)} className="text-gray-500 hover:text-gray-700 p-1" title="Print">
              <Printer size={16} />
            </button>
            <span className="text-xs text-gray-400">From: {recipe.fileName}</span>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-xl font-bold text-gray-800">{recipe.title || 'Untitled Recipe'}</h3>
              <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mt-1">
                {normalizeCategory(recipe.category)}
              </span>
            </div>
            <label className="flex items-center gap-2 cursor-pointer bg-gray-50 hover:bg-gray-100 rounded-lg px-3 py-2 border">
              <input type="checkbox" checked={recipe.approved} onChange={toggleApprovalInPreview} className="w-4 h-4" />
              <span className={`text-sm font-medium ${recipe.approved ? 'text-green-600' : 'text-gray-500'}`}>
                {recipe.approved ? 'Approved' : 'Approve'}
              </span>
            </label>
          </div>

          {ingredients.length > 0 && (
            <div className="mb-4">
              <h4 className="font-semibold text-sm text-gray-700 mb-2">Ingredients</h4>
              <ul className="list-disc list-inside space-y-1 text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                {ingredients.map((ing, i) => (<li key={i}>{ing}</li>))}
              </ul>
            </div>
          )}

          {instructions.length > 0 && (
            <div className="mb-4">
              <h4 className="font-semibold text-sm text-gray-700 mb-2">Instructions</h4>
              <ol className="list-decimal list-inside space-y-2 text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                {instructions.map((step, i) => (<li key={i}>{step}</li>))}
              </ol>
            </div>
          )}

          {recipe.notes && (
            <div className="mb-4">
              <h4 className="font-semibold text-sm text-gray-700 mb-2">Notes</h4>
              <p className="text-sm text-gray-600 bg-yellow-50 rounded-lg p-3">{recipe.notes}</p>
            </div>
          )}
        </div>

        <div className="bg-gray-50 px-4 py-3 border-t flex gap-2">
          <button onClick={() => printRecipe(recipe)}
            className="bg-gray-200 text-gray-700 py-2 px-3 rounded-lg hover:bg-gray-300 flex items-center justify-center gap-1 text-sm">
            <Printer size={16} /> Print
          </button>
          <button onClick={() => openEditPopup(index)}
            className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-1 text-sm">
            <Edit3 size={16} /> Edit Recipe
          </button>
          <button onClick={() => setShowPreview(false)}
            className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 flex items-center justify-center gap-1 text-sm">
            <X size={16} /> Close Preview
          </button>
        </div>
      </div>
    );
  };

  const totalItems = batchSource === 'images' ? imageFiles.length : deviceFiles.length;
  const totalProcessed = batchResults.length + batchErrors.length;
  const remaining = totalItems - totalProcessed;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between mb-4">
          <h2 className="text-2xl font-bold">Add Recipe</h2>
          <button onClick={onClose}><X className="text-gray-500" /></button>
        </div>

        {showEditPopup && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center p-4 z-[60]">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold flex items-center gap-2"><Edit3 size={18} /> Edit Recipe</h3>
                <button onClick={() => setShowEditPopup(false)}><X className="text-gray-500" /></button>
              </div>
              <div className="space-y-4">
                <input type="text" value={editRecipe.title}
                  onChange={(e) => setEditRecipe({ ...editRecipe, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg" placeholder="Recipe Title" />
                <select value={editRecipe.category}
                  onChange={(e) => setEditRecipe({ ...editRecipe, category: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg">
                  {categories.map((cat) => (<option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>))}
                </select>
                <textarea value={editRecipe.ingredients}
                  onChange={(e) => setEditRecipe({ ...editRecipe, ingredients: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg h-32" placeholder="Ingredients (one per line)" />
                <textarea value={editRecipe.instructions}
                  onChange={(e) => setEditRecipe({ ...editRecipe, instructions: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg h-40" placeholder="Instructions (one step per line)" />
                <textarea value={editRecipe.notes}
                  onChange={(e) => setEditRecipe({ ...editRecipe, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg h-20" placeholder="Notes" />
                <div className="flex gap-2">
                  <button onClick={saveEdit} className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 flex items-center justify-center gap-1">
                    <Save size={16} /> Save Changes
                  </button>
                  <button onClick={() => setShowEditPopup(false)} className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 flex items-center justify-center gap-1">
                    <X size={16} /> Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {showPreview && batchResults.length > 0 && !showEditPopup && (
          <div className="mb-6">
            <RecipePreviewCard recipe={batchResults[previewIndex]} index={previewIndex} total={batchResults.length} />
          </div>
        )}

        {batchMode && !showPreview && !loading && !showEditPopup && batchResults.length > 0 && (
          <div className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-lg">Parsed Recipes ({batchResults.length})</h3>
              <button onClick={saveApprovedRecipes} disabled={!batchResults.some(r => r.approved)}
                className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm hover:bg-green-700 disabled:bg-gray-300 flex items-center gap-1">
                <Save size={16} /> Save Approved ({batchResults.filter(r => r.approved).length})
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {batchResults.map((recipe, i) => (
                <div key={i} className={`border rounded-lg p-3 ${recipe.approved ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <input type="checkbox" checked={recipe.approved} onChange={() => toggleApproval(i)} className="w-4 h-4 mt-0.5" />
                        <span className="font-medium">{recipe.title || 'Untitled'}</span>
                        <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">{normalizeCategory(recipe.category)}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1 ml-6">From: {recipe.fileName}</p>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button onClick={() => printRecipe(recipe)} className="text-gray-500 hover:text-gray-700 p-1" title="Print"><Printer size={16} /></button>
                      <button onClick={() => openPreview(i)} className="text-gray-500 hover:text-blue-600 p-1" title="Preview"><Eye size={16} /></button>
                      <button onClick={() => openEditPopup(i)} className="text-gray-500 hover:text-blue-600 p-1" title="Edit"><Edit3 size={16} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {batchErrors.length > 0 && (
              <div className="mt-3">
                <h4 className="text-sm font-medium text-red-600 flex items-center gap-1"><AlertCircle size={14} /> Failed ({batchErrors.length})</h4>
                {batchErrors.map((err, i) => (<p key={i} className="text-xs text-red-500 mt-1">{err.file}: {err.error}</p>))}
              </div>
            )}
            <button onClick={() => { setBatchMode(false); setImageFiles([]); setDeviceFiles([]); }} className="mt-4 text-sm text-blue-600 hover:underline">
              ← Back to add recipe
            </button>
          </div>
        )}

        {loading && !batchMode && (
          <div className="text-center py-8">
            <Loader className="animate-spin mx-auto text-red-600 mb-2" size={48} />
            <p className="text-gray-600">Extracting recipe with Google AI...</p>
            <p className="text-xs text-gray-400 mt-1">This may take up to 30 seconds</p>
          </div>
        )}

        {loading && batchMode && (
          <div className="text-center py-8">
            <Loader className="animate-spin mx-auto text-red-600 mb-4" size={48} />
            <p className="text-gray-600 font-medium">Processing {batchSource}...</p>
            <div className="mt-3">
              <div className="text-3xl font-bold text-red-600">
                {totalProcessed}<span className="text-lg text-gray-400 font-normal"> / {totalItems}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">{batchResults.length} parsed • {batchErrors.length} failed • {remaining} remaining</p>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2 mt-4 max-w-xs mx-auto">
              <div className="bg-red-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${totalItems > 0 ? (totalProcessed / totalItems) * 100 : 0}%` }} />
            </div>
            {batchIndex >= 0 && (
              <p className="text-xs text-gray-400 mt-3 truncate max-w-xs mx-auto">
                Current: {batchSource === 'images' ? imageFiles[batchIndex]?.name : deviceFiles[batchIndex]?.name}
              </p>
            )}
          </div>
        )}

        {!batchMode && !showPreview && !showEditPopup && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-6">
            {[
              { id: 'manual', label: 'Manual', icon: <Plus size={18} /> },
              { id: 'url', label: 'From URL', icon: <Link size={18} /> },
              { id: 'image', label: 'From Image', icon: <Image size={18} /> },
              { id: 'file', label: 'From File', icon: <FileText size={18} /> },
            ].map(({ id, label, icon }) => (
              <button key={id} onClick={() => setAddMethod(id)}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border-2 transition text-sm ${
                  addMethod === id ? 'border-red-600 bg-red-50 text-red-700' : 'border-gray-300 text-gray-600 hover:border-gray-400'
                }`}>
                {icon} {label}
              </button>
            ))}
          </div>
        )}

        {!batchMode && !showPreview && !showEditPopup && addMethod === 'url' && !loading && (
          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700">Recipe URL</label>
            <input type="url" value={urlInput} onChange={(e) => setUrlInput(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg" placeholder="https://example.com/recipe" />
            <button onClick={parseRecipeFromURL} className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700">
              Extract Recipe from URL
            </button>
          </div>
        )}

        {!batchMode && !showPreview && !showEditPopup && addMethod === 'image' && !loading && (
          <div className="space-y-4">
            <div className="flex gap-2 mb-2">
              {['upload', 'url'].map((m) => (
                <button key={m} onClick={() => { setImageMethod(m); setImageFiles([]); setImageUrl(''); }}
                  className={`flex-1 py-2 px-4 rounded-lg border-2 transition text-sm ${
                    imageMethod === m ? 'border-red-600 bg-red-50 text-red-700' : 'border-gray-300 text-gray-600'
                  }`}>
                  {m === 'upload' ? 'Upload from Device' : 'Image URL'}
                </button>
              ))}
            </div>
            {imageMethod === 'upload' ? (
              <div>
                <input key={imageFileKey} type="file" accept="image/*" multiple
                  onChange={(e) => setImageFiles(Array.from(e.target.files))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                <p className="text-xs text-gray-400 mt-1">Accepted formats: JPG, PNG, GIF, WebP, HEIC. Select multiple for batch.</p>
                {imageFiles.length > 0 && (
                  <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-2 mt-2">
                    <p className="font-medium">{imageFiles.length} image(s) selected:</p>
                    {imageFiles.map((f, i) => (<p key={i} className="text-xs ml-2">• {f.name}</p>))}
                  </div>
                )}
              </div>
            ) : (
              <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg" placeholder="https://example.com/recipe-image.jpg" />
            )}
            <button onClick={parseRecipeFromImage}
              disabled={(imageMethod === 'upload' && imageFiles.length === 0) || (imageMethod === 'url' && !imageUrl.trim())}
              className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2">
              {imageMethod === 'upload' && imageFiles.length > 1 ? (
                <><Upload size={18} /> Process {imageFiles.length} Images</>
              ) : (
                'Extract Recipe from Image'
              )}
            </button>
          </div>
        )}

        {!batchMode && !showPreview && !showEditPopup && addMethod === 'file' && !loading && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Upload recipe files (.txt, .json, .md, .csv, .docx). Upload multiple files to process as a batch.
            </p>
            <input type="file" accept=".txt,.json,.md,.csv,.docx" multiple
              onChange={(e) => setDeviceFiles(Array.from(e.target.files))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
            {deviceFiles.length > 0 && (
              <div className="text-sm text-gray-600 bg-gray-50 rounded-lg p-2">
                <p className="font-medium">{deviceFiles.length} file(s) selected:</p>
                {deviceFiles.map((f, i) => (<p key={i} className="text-xs ml-2">• {f.name}</p>))}
              </div>
            )}
            <button onClick={parseRecipeFromFile} disabled={deviceFiles.length === 0}
              className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2">
              {deviceFiles.length > 1 ? (<><Upload size={18} /> Process {deviceFiles.length} Files</>) : ('Extract Recipe from File')}
            </button>
          </div>
        )}

        {!batchMode && !showPreview && !showEditPopup && addMethod === 'manual' && !loading && (
          <div className="space-y-4">
            <input type="text" value={newRecipe.title}
              onChange={(e) => setNewRecipe({ ...newRecipe, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg" placeholder="Recipe Title" />
            <select value={newRecipe.category}
              onChange={(e) => setNewRecipe({ ...newRecipe, category: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg">
              {categories.map((cat) => (<option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>))}
            </select>
            <textarea
              value={Array.isArray(newRecipe.ingredients) ? newRecipe.ingredients.join('\n') : newRecipe.ingredients}
              onChange={(e) => setNewRecipe({ ...newRecipe, ingredients: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg h-32" placeholder="Ingredients (one per line)" />
            <textarea
              value={Array.isArray(newRecipe.instructions) ? newRecipe.instructions.join('\n') : newRecipe.instructions}
              onChange={(e) => setNewRecipe({ ...newRecipe, instructions: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg h-40" placeholder="Instructions (one step per line)" />
            <textarea value={newRecipe.notes}
              onChange={(e) => setNewRecipe({ ...newRecipe, notes: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg h-20" placeholder="Notes" />
            <button onClick={handleSave} className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700">
              Add Recipe
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
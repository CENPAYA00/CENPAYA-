import { useEffect, useRef, useState } from 'react';
import { listCountries } from '../lib/countries';
import { supabaseApiRequest, getCenPayaGatewayUrl, getSupabaseAccessToken } from '../lib/supabaseApi';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Image as ImageIcon, X, MapPin, FileText, Check, Zap
} from 'lucide-react';
import { getCachedUser } from '../lib/cache';
import { supabase } from '../lib/supabase';
import { createMarketplaceListing, getListingCategories } from '../lib/marketplaceDirect';
import { compressImage } from '../utils/compressImage';
import Select from '../components/Select';
import {
  Field, ToggleRow, BottomSheet, ListingCategoryPicker, ListingAvailabilityPicker
} from '../components/CreateListingParts';

type Category = {
  id: string;
  slug: string;
  display_name: string;
  icon: string | null;
  listing_type: string;
  section: string;
  display_order: number;
};

type Availability = 'single' | 'in_stock';

export default function CreateListing() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<any>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [availability, setAvailability] = useState<Availability>('single');

  const [priceSingle, setPriceSingle] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [usePriceRange, setUsePriceRange] = useState(false);

  // Location
  const [countries, setCountries] = useState<any[]>([]);
  const [countryIso, setCountryIso] = useState('CM');
  const [regions, setRegions] = useState<string[]>([]);
  const [region, setRegion] = useState('');
  const [cities, setCities] = useState<string[]>([]);
  const [city, setCity] = useState('');

  const [offerShipping, setOfferShipping] = useState(false);
  const [hideFromFriends, setHideFromFriends] = useState(false);
  const [boostAfterPublish, setBoostAfterPublish] = useState(false);

  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [docs, setDocs] = useState<File[]>([]);
  const [listingVideoFiles, setListingVideoFiles] = useState<File[]>([]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showCategories, setShowCategories] = useState(false);
  const [showAvailability, setShowAvailability] = useState(false);

  useEffect(() => {
    const load = async () => {
      const u = await getCachedUser();
      setUser(u);
      try {
        const [categoryRows, countryDataRaw] = await Promise.all([
          getListingCategories(),
          listCountries(),
        ]);
        const normalizedCategories = categoryRows.map(c => ({
          ...c, section: c.section || 'products', display_order: c.display_order ?? 0,
        }));
        setCategories(normalizedCategories as Category[]);
        const countryData = (countryDataRaw || []).map((c: any) => ({
          ...c, code: c.country_code || c.code, flag_emoji: c.flag_emoji || '',
          regions: c.regions?.length ? c.regions : ['Other'],
          cities: c.cities || { Other: ['Other'] },
        }));
        setCountries(countryData);
        const iso = u?.country_code || u?.country_iso || 'CM';
        setCountryIso(iso);
        const countryRow = countryData.find((x: any) => x.code === iso);
        const rList: string[] = countryRow?.regions || ['Other'];
        setRegions(rList);
        const initialRegion = u?.location_region || u?.region || rList[0] || 'Other';
        setRegion(initialRegion);
        const cList: string[] = (countryRow?.cities || {})[initialRegion] || ['Other'];
        setCities(cList);
        setCity(u?.location_city || u?.city || cList[0] || 'Other');
      } catch (error: any) { setErrorMsg(error.message || 'Could not load listing setup'); }
    };
    void load();
  }, []);

  useEffect(() => {
    if (countries.length === 0) return;
    const c = countries.find(x => x.code === countryIso);
    const rList: string[] = Array.isArray(c?.regions) ? c.regions : [];
    setRegions(rList);
    if (!rList.includes(region)) setRegion(rList[0] || '');
  }, [countryIso, countries]);

  useEffect(() => {
    if (countries.length === 0) return;
    const c = countries.find(x => x.code === countryIso);
    const cList: string[] = (c?.cities || {})[region] || [];
    setCities(cList);
    if (!cList.includes(city)) setCity(cList[0] || '');
  }, [region, countries, countryIso]);

  useEffect(() => {
    return () => { previews.forEach(p => URL.revokeObjectURL(p)); };
  }, [previews]);

  const handleImagePick = (files: FileList) => {
    const arr = Array.from(files);
    const next = [...images, ...arr].slice(0, 10);
    setImages(next);
    setPreviews(next.map(f => URL.createObjectURL(f)));
  };

  const removeImage = (idx: number) => {
    const next = images.filter((_, i) => i !== idx);
    setImages(next);
    setPreviews(next.map(f => URL.createObjectURL(f)));
  };

  const handleDocPick = (files: FileList) => {
    const arr = Array.from(files);
    setDocs([...docs, ...arr].slice(0, 5));
  };

  const handlePublish = async () => {
    setErrorMsg('');
    if (!title.trim() || title.trim().length < 3) return setErrorMsg('Title must be at least 3 characters.');
    if (!selectedCategory) return setErrorMsg('Please select a category.');
    if (!region || !city) return setErrorMsg('Please select the region and city.');

    const finalPrice = usePriceRange ? null : Number(priceSingle);
    if (!usePriceRange && (!finalPrice || finalPrice <= 0)) {
      return setErrorMsg('Enter a valid price, or enable price range.');
    }
    if (usePriceRange && (!priceMin || Number(priceMin) <= 0)) {
      return setErrorMsg('Enter a valid minimum price.');
    }
    if (usePriceRange && priceMax && (Number(priceMax) <= 0 || Number(priceMax) < Number(priceMin))) {
      return setErrorMsg('Maximum price must be greater than or equal to the minimum price.');
    }

    const me = user || await getCachedUser();
    if (!me) return setErrorMsg('You must be logged in.');

    setLoading(true);
    try {
      const uploadFile = async (file: File, folder: string) => {
        const form = new FormData();
        form.append('file', file, file.name);
        form.append('folder', folder);
        const token = getSupabaseAccessToken();
        const response = await fetch(getCenPayaGatewayUrl('/api/market/media'), {
          method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {}, body: form,
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.url) throw new Error(result.error || 'File upload failed');
        return result.url as string;
      };
      const imageUrls: string[] = [];
      for (const img of images) imageUrls.push(await uploadFile(await compressImage(img), 'listings/images'));
      const docUrls: string[] = [];
      for (const doc of docs) docUrls.push(await uploadFile(doc, 'listings/documents'));

      const priceType = usePriceRange ? 'negotiable' : 'fixed';
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error('Please sign in again before publishing.');
      const result = await createMarketplaceListing(authData.user.id, {
        title: title.trim(),
        description: description.trim() || '',
        category_id: selectedCategory.id,
        listing_type: selectedCategory.listing_type === 'service' ? 'service' : 'product',
        country_code: countryIso,
        price_type: priceType,
        price_amount: usePriceRange ? Number(priceMin) : Number(finalPrice),
        currency_code: 'XAF',
        region, city, location: [city, region].filter(Boolean).join(', '),
        category_label: selectedCategory.display_name,
        delivery_required: offerShipping,
        availability: availability === 'in_stock' ? 'in_stock' : 'single',
        images_json: imageUrls, documents_json: docUrls,
        price_is_range: usePriceRange, price_min: usePriceRange ? Number(priceMin) : Number(finalPrice),
        price_max: usePriceRange ? (priceMax ? Number(priceMax) : Number(priceMin)) : Number(finalPrice),
        hide_from_friends: hideFromFriends,
        status: 'active', moderation_status: 'pending', sale_state: 'available',
        published_at: new Date().toISOString(), is_active: true,
      });

      if (listingVideoFiles.length) {
        try {
          const videoIds: string[] = [];
          for (const videoFile of listingVideoFiles.slice(0, 5)) {
            if (!videoFile.type.startsWith('video/') || videoFile.size > 500 * 1024 * 1024) throw new Error('Each listing video must be a supported format up to 500 MB.');
            const intent = await supabaseApiRequest<{ data: { video_id: string; upload_url: string; method: string; headers: Record<string, string> } }>('/api/video-assets/upload-intent', {
              method: 'POST', body: JSON.stringify({ purpose: 'listing', related_id: result.id, mime_type: videoFile.type, size_bytes: videoFile.size, filename: videoFile.name }),
            });
            const uploaded = await fetch(intent.data.upload_url, { method: intent.data.method, headers: intent.data.headers, body: videoFile });
            if (!uploaded.ok) throw new Error('A listing video could not be uploaded.');
            await supabaseApiRequest(`/api/video-assets/${encodeURIComponent(intent.data.video_id)}/complete`, { method: 'POST', body: JSON.stringify({}) });
            let ready = false;
            for (let attempt = 0; attempt < 120; attempt++) {
              await new Promise(resolve => window.setTimeout(resolve, 3000));
              const status = await supabaseApiRequest<{ data: { status: string } }>(`/api/video-assets/${encodeURIComponent(intent.data.video_id)}/status`);
              if (status.data.status === 'ready') { ready = true; break; }
              if (status.data.status === 'failed') throw new Error('A listing video failed processing.');
            }
            if (!ready) throw new Error('Listing video processing is taking longer than expected.');
            videoIds.push(intent.data.video_id);
          }
          await supabaseApiRequest(`/api/market/listings/${encodeURIComponent(result.id)}/videos`, { method: 'POST', body: JSON.stringify({ video_ids: videoIds }) });
        } catch (videoError: any) {
          alert(`Your listing was published, but its video could not be attached: ${videoError?.message || 'Please add it again from the listing page.'}`);
        }
      }
      alert('Listing published!');
      navigate(boostAfterPublish ? `/boosted?type=listing&id=${encodeURIComponent(result.id)}` : `/listing/${result.id}`);
    } catch (e: any) {
      setErrorMsg(e.message || 'Could not publish listing.');
    }
    setLoading(false);
  };

  // Group categories by section (hide 'services')
  const sections = categories
    .filter(c => c.section !== 'services')
    .reduce<Record<string, Category[]>>((acc, c) => {
      (acc[c.section] = acc[c.section] || []).push(c);
      return acc;
    }, {});

  return (
    <div className="pb-32">
      <div className="flex items-center justify-between px-3 py-3 border-b border-gray-100 dark:border-darkline bg-white dark:bg-darkcard sticky top-0 z-10">
        <button onClick={() => navigate(-1)} className="text-navy dark:text-white cursor-pointer">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-[15px] font-bold text-navy dark:text-white">New listing</h1>
        <button
          onClick={handlePublish}
          disabled={loading}
          className="text-accent text-[13px] font-bold disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'Publishing…' : 'Publish'}
        </button>
      </div>

      <div className="px-3 py-3 space-y-3">
        <label className="flex items-center gap-2 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard p-3 cursor-pointer">
          <input type="checkbox" checked={boostAfterPublish} onChange={e => setBoostAfterPublish(e.target.checked)} className="accent-[#12935a]" />
          <span className="flex-1 text-[11px] font-semibold text-navy dark:text-white">Boost this listing after publishing</span>
          <Zap size={15} className="text-accent" />
        </label>
        <p className="text-[9px] text-gray-400 -mt-2">Choose a boost plan and confirm any payment after publishing.</p>
        <Field
          label="Category"
          value={selectedCategory?.display_name || 'Select'}
          onClick={() => setShowCategories(true)}
          accent={!!selectedCategory}
        />

        <div>
          <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">What are you selling?</p>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Generator 5KVA Petrol"
            className="w-full p-3 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard text-[13px]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400">Price (XAF)</p>
            <button
              onClick={() => setUsePriceRange(v => !v)}
              className="text-[10px] font-bold text-accent cursor-pointer"
            >
              {usePriceRange ? 'Use single price' : 'Use price range'}
            </button>
          </div>
          {!usePriceRange ? (
            <input
              type="number"
              value={priceSingle}
              onChange={e => setPriceSingle(e.target.value)}
              placeholder="e.g. 280000"
              className="w-full p-3 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard text-[13px]"
            />
          ) : (
            <div className="flex gap-2">
              <input
                type="number"
                value={priceMin}
                onChange={e => setPriceMin(e.target.value)}
                placeholder="Min"
                className="flex-1 p-3 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard text-[13px]"
              />
              <input
                type="number"
                value={priceMax}
                onChange={e => setPriceMax(e.target.value)}
                placeholder="Max"
                className="flex-1 p-3 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard text-[13px]"
              />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 flex items-center gap-1">
            <MapPin size={12} /> Location
          </p>
          {regions.length > 0 && (
            <Select
              value={region}
              onChange={setRegion}
              options={regions.map(r => ({ value: r, label: r }))}
              placeholder="Choose region"
            />
          )}
          {cities.length > 0 && (
            <Select
              value={city}
              onChange={setCity}
              options={cities.map(c => ({ value: c, label: c }))}
              placeholder="Choose city"
            />
          )}
        </div>

        <div>
          <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">Description</p>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            rows={5}
            placeholder="Add details about condition, size, etc."
            className="w-full p-3 rounded-xl border border-gray-200 dark:border-darkline bg-white dark:bg-darkcard text-[13px] resize-none"
          />
        </div>

        <Field
          label="Availability"
          value={availability === 'single' ? 'List as Single Item' : 'List as In Stock'}
          onClick={() => setShowAvailability(true)}
        />

        <ToggleRow label="Offer shipping" value={offerShipping} onChange={setOfferShipping} />
        <ToggleRow label="Hide from friends" value={hideFromFriends} onChange={setHideFromFriends} />

        <div>
          <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-2">
            Photos ({images.length}/10)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {previews.map((src, i) => (
              <div key={i} className="relative aspect-square">
                <img src={src} alt="" className="w-full h-full object-cover rounded-lg" />
                <button
                  onClick={() => removeImage(i)}
                  className="absolute top-1 right-1 w-6 h-6 bg-black/70 text-white rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            {images.length < 10 && (
              <button
                onClick={() => fileRef.current?.click()}
                className="aspect-square border-2 border-dashed border-gray-300 dark:border-darkline rounded-lg flex flex-col items-center justify-center text-gray-400 cursor-pointer"
              >
                <ImageIcon size={22} />
                <span className="text-[9px] mt-1 font-bold">Add photo</span>
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={e => e.target.files && handleImagePick(e.target.files)}
          />
        </div>

        <div>
          <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-2">Listing videos (optional · maximum 5 minutes each)</p>
          <button type="button" onClick={() => videoRef.current?.click()} className="w-full p-3 rounded-xl border-2 border-dashed border-gray-300 dark:border-darkline text-[12px] text-gray-500 flex items-center justify-center gap-2 cursor-pointer">
            Add video
          </button>
          <input ref={videoRef} type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska" multiple className="hidden" onChange={e => {
            const selected = Array.from(e.target.files || []);
            setListingVideoFiles(prev => [...prev, ...selected].slice(0, 5));
            if (videoRef.current) videoRef.current.value = '';
          }} />
          {listingVideoFiles.map((file, i) => (
            <div key={i} className="flex items-center gap-2 mt-2 p-2 rounded-lg bg-gray-50 dark:bg-darkbg">
              <span className="flex-1 text-[11px] truncate">{file.name}</span>
              <button type="button" onClick={() => setListingVideoFiles(prev => prev.filter((_, index) => index !== i))} className="text-red-500"><X size={12} /></button>
            </div>
          ))}
        </div>

        <div>
          <p className="text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-2 flex items-center gap-1">
            <FileText size={12} /> Documents (PDF, DOC, PPT, XLS) — optional
          </p>
          <button
            onClick={() => docRef.current?.click()}
            className="w-full p-3 rounded-xl border-2 border-dashed border-gray-300 dark:border-darkline text-[12px] text-gray-500 flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileText size={14} /> Add document
          </button>
          {docs.length > 0 && (
            <div className="mt-2 space-y-1">
              {docs.map((d, i) => (
                <div key={i} className="flex items-center gap-2 bg-gray-50 dark:bg-darkbg p-2 rounded-lg">
                  <FileText size={12} className="text-accent" />
                  <span className="flex-1 text-[11px] truncate text-navy dark:text-white">{d.name}</span>
                  <button
                    onClick={() => setDocs(docs.filter((_, x) => x !== i))}
                    className="text-red-500 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <input
            ref={docRef}
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            multiple
            className="hidden"
            onChange={e => e.target.files && handleDocPick(e.target.files)}
          />
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-[11px] p-3 rounded-xl">
            {errorMsg}
          </div>
        )}
      </div>

      {showCategories && (
        <ListingCategoryPicker
          sections={sections}
          selectedId={selectedCategory?.id}
          onSelect={c => { setSelectedCategory(c); setShowCategories(false); }}
          onClose={() => setShowCategories(false)}
        />
      )}

      {showAvailability && (
        <ListingAvailabilityPicker
          value={availability}
          onChange={v => { setAvailability(v); setShowAvailability(false); }}
          onClose={() => setShowAvailability(false)}
        />
      )}
    </div>
  );
}

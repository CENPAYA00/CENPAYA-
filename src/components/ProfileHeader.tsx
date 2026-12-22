import { useRef } from 'react';
import { Share2, Camera, Calendar, MapPin, Briefcase, BadgeCheck, ShieldCheck, Star } from 'lucide-react';
import { useI18n } from '../contexts/i18n';

type Props = {
  user: any;
  uploading: boolean;
  commerceCount: number;
  onUpload: (file: File, kind: 'avatar' | 'cover') => void;
  onEdit: () => void;
  onShare: () => void;
};

export default function ProfileHeader({ user, uploading, commerceCount, onUpload, onEdit, onShare }: Props) {
  const { t } = useI18n();
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const locationLine = [user.city, user.region, user.country_iso].filter(Boolean).join(', ');

  return (
    <>
      <div className="relative h-40 bg-gradient-to-br from-brand to-brand-dark">
        {user.cover_url && <img src={user.cover_url} alt="" className="w-full h-full object-cover" />}
        <button
          onClick={() => coverRef.current?.click()}
          disabled={uploading}
          className="absolute bottom-3 right-3 w-10 h-10 bg-white/95 dark:bg-darkcard/95 backdrop-blur-sm rounded-full flex items-center justify-center shadow-md cursor-pointer border border-gray-200 dark:border-darkline hover:bg-white transition-colors"
        >
          <Camera size={18} className="text-gray-800 dark:text-gray-200" />
        </button>
        <input
          ref={coverRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0], 'cover')}
        />
      </div>

      <div className="px-4 -mt-12">
        <div className="flex items-end justify-between">
          <div className="relative">
            <div className="w-24 h-24 rounded-full border-4 border-white dark:border-darkcard bg-accent flex items-center justify-center text-white font-black text-3xl overflow-hidden shadow-sm">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                user.username?.[0]?.toUpperCase()
              )}
            </div>
            <button
              onClick={() => avatarRef.current?.click()}
              disabled={uploading}
              className="absolute bottom-0 right-0 w-8 h-8 bg-[#12935a] text-white rounded-full flex items-center justify-center border-2 border-white dark:border-darkcard shadow-md cursor-pointer hover:bg-[#0f7a4a] transition-colors"
            >
              <Camera size={14} />
            </button>
            <input
              ref={avatarRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0], 'avatar')}
            />
          </div>

          <div className="flex gap-2 pb-2">
            <button
              onClick={onEdit}
              className="bg-[#12935a] text-white text-[11px] font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              Edit profile
            </button>
            <button
              onClick={onShare}
              className="bg-white dark:bg-darkcard text-navy dark:text-white text-[11px] font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm border border-gray-100 dark:border-darkline"
            >
              <Share2 size={12} /> {t('share_profile')}
            </button>
          </div>
        </div>

        <div className="mt-3">
          <h1 className="text-[20px] font-black text-navy dark:text-white">{user.username}</h1>
          <p className="text-[12px] text-gray-500 flex items-center gap-1 mt-1">
            <Calendar size={12} /> {t('member_since')}{' '}
            {new Date(user.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
          </p>

          <div className="flex flex-wrap items-center gap-2 mt-2">
            {user.is_subscribed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-1 text-[9px] font-bold">
                <BadgeCheck size={11} /> Verified membership
              </span>
            )}
            {user.is_phone_verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 px-2 py-1 text-[9px] font-bold">
                <ShieldCheck size={11} /> Verified account
              </span>
            )}
            {Number(user.reviews_count || 0) > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 px-2 py-1 text-[9px] font-bold">
                <Star size={11} fill="currentColor" /> Trust · {Number(user.average_rating || 0).toFixed(1)} ({user.reviews_count})
              </span>
            )}
          </div>

          {locationLine && (
            <p className="text-[12px] text-gray-500 mt-1 flex items-center gap-1">
              <MapPin size={12} className="text-accent" /> {locationLine}
            </p>
          )}
          {user.occupation && (
            <p className="text-[12px] text-gray-500 mt-1 flex items-center gap-1">
              <Briefcase size={12} className="text-accent" /> {user.occupation}
            </p>
          )}
          {user.bio && (
            <p className="text-[13px] text-gray-700 dark:text-gray-300 mt-2 leading-relaxed">{user.bio}</p>
          )}
        </div>

        <div className="flex gap-6 mt-4 border-y border-gray-100 dark:border-darkline py-3">
          <div className="text-[13px]">
            <strong className="text-navy dark:text-white text-[15px]">{commerceCount}</strong>{' '}
            <span className="text-gray-500">Listings & services</span>
          </div>
        </div>
      </div>
    </>
  );
            }

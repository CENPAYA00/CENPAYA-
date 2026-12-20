import { Link } from 'react-router-dom';
import { PenSquare, Video, PackagePlus, BriefcaseBusiness, Megaphone } from 'lucide-react';

/** Add to Profile or sidebar. Promotion history is management, not primary navigation. */
export default function CreatorActions() {
  const actions = [
    { to: '/create-post', label: 'Create post', icon: PenSquare },
    { to: '/reels', label: 'My reels', icon: Video },
    { to: '/create-listing', label: 'Add product', icon: PackagePlus },
    { to: '/create-service', label: 'Offer service', icon: BriefcaseBusiness },
    { to: '/boosted', label: 'My promotions', icon: Megaphone },
  ];
  return <section aria-label="Create and manage" className="rounded-2xl bg-white p-4 dark:bg-darkcard">
    <h2 className="mb-3 text-sm font-bold text-navy dark:text-white">Create & manage</h2>
    <div className="grid grid-cols-2 gap-2">{actions.map(({ to, label, icon: Icon }) => <Link key={to} to={to} className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-3 text-xs font-semibold text-navy focus-visible:outline focus-visible:outline-2 dark:border-gray-700 dark:text-white"><Icon size={17} aria-hidden="true" />{label}</Link>)}</div>
  </section>;
}

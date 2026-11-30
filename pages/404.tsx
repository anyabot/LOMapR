import { useEffect } from 'react';
import NotFound from '@/components/notFound';

// Entities added to the data after the last build have no path page yet; their query page still works.
const FALLBACK: [string, string][] = [
  ['^/units/([^/]+)/?$', '/units/detail/?id=$1'],
  ['^/iw/([^/]+)/?$', '/iw/detail/?id=$1'],
  ['^/world/([^/]+)/(\\d+)/([^/]+)/?$', '/world/stage/?id=$1&zone=$2&stage=$3'],
  ['^/world/([^/]+)/(\\d+)/?$', '/world/stage/?id=$1&zone=$2'],
  ['^/world/([^/]+)/?$', '/world/detail/?id=$1'],
];

// Runs while the static HTML parses, so the 404 text never paints before the redirect.
const FORWARD = `(function(){var p=location.pathname,s=location.search,f=${JSON.stringify(FALLBACK)};`
  + `for(var i=0;i<f.length;i++){var r=new RegExp(f[i][0]);if(r.test(p)){`
  + `document.documentElement.classList.add('lo-forwarding');`
  + `location.replace(p.replace(r,f[i][1])+(s?'&'+s.slice(1):''));return}}})()`;

export default function NotFoundPage() {
  useEffect(() => {
    if (document.documentElement.classList.contains('lo-forwarding')) return;
    const { pathname, search } = window.location;
    for (const [src, to] of FALLBACK) {
      const re = new RegExp(src);
      if (re.test(pathname)) {
        document.documentElement.classList.add('lo-forwarding');
        window.location.replace(`${pathname.replace(re, to)}${search ? `&${search.slice(1)}` : ''}`);
        return;
      }
    }
  }, []);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: FORWARD }} />
      <div className="lo-not-found"><NotFound /></div>
    </>
  );
}

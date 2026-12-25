import { profileRows, type PublicProfile } from "@/modules/merchants/profile";

export function ProfileDetails({profile}: {profile?: PublicProfile}) {
  const rows = profileRows(profile);
  if (!rows.length) return null;
  return <section className="sheet shop-details" aria-label="معلومات المحل"><h3>معلومات المحل</h3>
    <dl>{rows.map(({key,label,value,href}) => <div key={key}><dt>{label}</dt><dd>
      {href ? <a href={href} rel="noreferrer"><bdi>{value}</bdi></a> : <bdi>{value}</bdi>}
    </dd></div>)}</dl>
  </section>;
}

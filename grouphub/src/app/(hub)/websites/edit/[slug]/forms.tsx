"use client";
import { FormError, Optional, useHubForm, type FormState } from "@/components/form-bits";
import type { NewsItem, SiteContent } from "@/lib/site-content";

type Action = (s: FormState, f: FormData) => Promise<FormState>;

function Save({ pending, label = "Save and publish" }: { pending: boolean; label?: string }) {
  return (
    <button type="submit" disabled={pending} className="btn-primary">
      {pending ? "Publishing…" : label}
    </button>
  );
}

export function BasicsForm({ action, content }: { action: Action; content: Pick<SiteContent, "tagline" | "strapline" | "contact"> }) {
  const f = useHubForm(action);
  const c = content.contact;
  return (
    <form key={f.key} action={f.formAction} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="tagline" className="label">
            Tagline
          </label>
          <input id="tagline" name="tagline" required maxLength={120} defaultValue={f.val("tagline", content.tagline)} className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="strapline" className="label">
            Strapline <Optional />
          </label>
          <input id="strapline" name="strapline" maxLength={120} defaultValue={f.val("strapline", content.strapline)} className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address" className="label">
            Full address
          </label>
          <input id="address" name="address" required maxLength={200} defaultValue={f.val("address", c.address)} className="field" />
        </div>
        <div>
          <label htmlFor="addressShort" className="label">
            Short address <span className="font-normal text-muted">(header and footer)</span>
          </label>
          <input id="addressShort" name="addressShort" required maxLength={100} defaultValue={f.val("addressShort", c.addressShort)} className="field" />
        </div>
        <div>
          <label htmlFor="mapQuery" className="label">
            Place to show on the map
          </label>
          <input id="mapQuery" name="mapQuery" maxLength={200} defaultValue={f.val("mapQuery", c.mapQuery)} className="field" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i}>
            <label htmlFor={`phone${i}`} className="label">
              Phone {i} {i > 1 && <Optional />}
            </label>
            <input id={`phone${i}`} name={`phone${i}`} type="tel" required={i === 1} defaultValue={f.val(`phone${i}`, c.phones[i - 1])} placeholder="+234 …" className="field" />
          </div>
        ))}
        <div>
          <label htmlFor="whatsapp" className="label">
            WhatsApp number
          </label>
          <input id="whatsapp" name="whatsapp" type="tel" required defaultValue={f.val("whatsapp", c.whatsapp)} placeholder="2347035545186" className="field" />
          <p className="mt-1 text-xs text-muted">With the country code, no + or spaces.</p>
        </div>
        <div>
          <label htmlFor="email" className="label">
            Email shown on the site
          </label>
          <input id="email" name="email" type="email" required defaultValue={f.val("email", c.email)} className="field" />
        </div>
      </div>
      <FormError error={f.state?.error} />
      <Save pending={f.pending} />
    </form>
  );
}

export function BannerForm({ action, banner }: { action: Action; banner: SiteContent["banner"] }) {
  const f = useHubForm(action);
  return (
    <form key={f.key} action={f.formAction} className="space-y-4">
      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" name="show" defaultChecked={f.checked("show", banner.show)} className="h-4 w-4" /> Show the notice on every page
      </label>
      <div>
        <label htmlFor="text" className="label">
          Notice
        </label>
        <input id="text" name="text" maxLength={200} defaultValue={f.val("text", banner.text)} placeholder="e.g. Our office is closed from 24 Dec to 2 Jan. Call us for emergencies." className="field" />
      </div>
      <div>
        <label htmlFor="link" className="label">
          Link for “Read more” <Optional />
        </label>
        <input id="link" name="link" maxLength={300} defaultValue={f.val("link", banner.link)} placeholder="/news/ or https://…" className="field" />
      </div>
      <FormError error={f.state?.error} />
      <Save pending={f.pending} />
    </form>
  );
}

export function NewsForm({ action, item, today, cancelHref }: { action: Action; item?: NewsItem; today: string; cancelHref?: string }) {
  const f = useHubForm(action);
  return (
    <form key={f.key} action={f.formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <div>
          <label htmlFor="n-title" className="label">
            Title
          </label>
          <input id="n-title" name="title" required maxLength={150} defaultValue={f.val("title", item?.title)} className="field" />
        </div>
        <div>
          <label htmlFor="n-date" className="label">
            Date
          </label>
          <input id="n-date" name="date" type="date" required defaultValue={f.val("date", item?.date ?? today)} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="n-body" className="label">
          Story
        </label>
        <textarea id="n-body" name="body" rows={6} required maxLength={5000} defaultValue={f.val("body", item?.body)} className="field" />
        <p className="mt-1 text-xs text-muted">Leave an empty line between paragraphs.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="n-photo" className="label">
            {item?.image ? "Replace the photo" : "Photo"} <Optional />
          </label>
          <input id="n-photo" name="photo" type="file" accept=".jpg,.jpeg,.png,.webp" className="field file:mr-3 file:rounded-md file:border-0 file:bg-canvas file:px-3 file:py-1 file:text-sm file:font-medium" />
          <p className="mt-1 text-xs text-muted">JPG, PNG or WebP, up to 3 MB.</p>
          {item?.image && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="removePhoto" className="h-4 w-4" /> Remove the current photo
            </label>
          )}
        </div>
        <div>
          <label htmlFor="n-alt" className="label">
            What the photo shows <Optional />
          </label>
          <input id="n-alt" name="imageAlt" maxLength={200} defaultValue={f.val("imageAlt", item?.imageAlt)} placeholder="For people using screen readers" className="field" />
        </div>
      </div>
      <FormError error={f.state?.error} />
      <div className="flex flex-wrap gap-3">
        <Save pending={f.pending} label={item ? "Save and publish" : "Publish news"} />
        {cancelHref && (
          <a href={cancelHref} className="btn-ghost">
            Cancel
          </a>
        )}
      </div>
    </form>
  );
}

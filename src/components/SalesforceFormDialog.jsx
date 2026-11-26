import { useEffect, useRef, useState } from 'react';

/**
 * Popup that loads one of the client's 123FormBuilder forms, which feed
 * submissions straight into Salesforce.
 *
 * The client's embed code is a <script> that, when it runs, finds itself in
 * the page, swaps itself for an auto-resizing <iframe> and removes itself. A
 * <script> written into JSX never executes, so the same tag is built by hand
 * and appended to the dialog each time it opens; closing empties the mount,
 * so every open starts on a fresh form.
 *
 * Same native <dialog> pattern as VolunteerDialog: showModal() supplies focus
 * trapping, Esc to close and the backdrop.
 */

const EMBED_ORIGIN = 'https://salesforce.123formbuilder.com';

function SalesforceFormDialog({ form, onClose }) {
  const dialogRef = useRef(null);
  const mountRef = useRef(null);
  // 'loading' | 'ready' | 'error'
  const [status, setStatus] = useState('loading');
  const open = form != null;

  useEffect(() => {
    const dialog = dialogRef.current;
    const mount = mountRef.current;
    if (!dialog || !mount) return undefined;
    if (!open) {
      if (dialog.open) dialog.close();
      return undefined;
    }

    dialog.showModal();
    // A modal <dialog> doesn't stop the page behind it from scrolling.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Attributes mirror the client's embed snippet exactly; `title` is passed
    // through by the embed script onto the iframe it creates.
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = `${EMBED_ORIGIN}/embed/${form.id}.js`;
    script.title = form.title;
    script.setAttribute('data-role', 'form');
    script.setAttribute('data-default-width', '800px');
    script.setAttribute('data-custom-vars', 'hasEmbedFormStyle=1');
    // A load or error that lands after the popup has closed must not carry
    // over into the next open.
    let active = true;
    script.onerror = () => {
      if (active) setStatus('error');
    };

    // Hide the loading note once the iframe the script inserts has loaded.
    const observer = new MutationObserver(() => {
      const iframe = mount.querySelector('iframe');
      if (!iframe) return;
      observer.disconnect();
      iframe.addEventListener(
        'load',
        () => {
          if (active) setStatus('ready');
        },
        { once: true },
      );
    });
    observer.observe(mount, { childList: true });

    mount.appendChild(script);

    return () => {
      active = false;
      observer.disconnect();
      mount.replaceChildren();
      document.body.style.overflow = previousOverflow;
    };
  }, [open, form]);

  function handleClose() {
    setStatus('loading');
    onClose();
  }

  // Clicks on the backdrop land on the <dialog> element itself; clicks inside
  // the panel land on its children.
  function handleBackdropClick(event) {
    if (event.target === dialogRef.current) dialogRef.current.close();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      onClick={handleBackdropClick}
      aria-label={form?.title}
      className="m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[860px] overflow-y-auto rounded-card bg-white p-0 backdrop:bg-[rgba(24,33,45,0.7)]"
    >
      <div className="relative px-4 pb-6 pt-14 sm:px-8 sm:pb-8">
        <button
          type="button"
          onClick={() => dialogRef.current.close()}
          aria-label="Close"
          className="absolute right-[12px] top-[12px] flex size-[40px] items-center justify-center rounded-full font-sans text-[28px] leading-none text-bl-600 transition-colors hover:bg-[#e8eaef]"
        >
          &times;
        </button>

        {status === 'loading' && (
          <p className="py-16 text-center font-sans text-[16px] text-gray-59" role="status">
            Loading form…
          </p>
        )}
        {status === 'error' && (
          <p className="py-16 text-center font-sans text-[16px] text-error" role="alert">
            We couldn&apos;t load this form. Please check your connection and try again, or email
            us at{' '}
            <a href="mailto:info@stephenstablecolorado.org" className="underline">
              info@stephenstablecolorado.org
            </a>
            .
          </p>
        )}

        <div ref={mountRef} />
      </div>
    </dialog>
  );
}

export default SalesforceFormDialog;

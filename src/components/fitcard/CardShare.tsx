import { useRef, useState } from 'react';
import { Copy, Download, Image as ImageIcon, MessageCircle, Share2 } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Button, useToast } from '../kit';
import { categoryLabel } from '../../features/community/logic';
import { canvasToBlob, drawCardImage, saveImage, shareOrSaveImage } from '../../features/fitcard/cardImage';
import { imageModel, sharePageUrl, type UniversalCard } from '../../features/fitcard/universalCard';

/**
 * Share the card: as a Story-sized image (Instagram Stories, WhatsApp Status, any app via the share sheet), save the
 * image, send the link on WhatsApp, or copy the link.
 */
export function CardShare({ card, layout = 'full' }: { card: UniversalCard; layout?: 'full' | 'row' }) {
  const toast = useToast();
  const qrRef = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState<'share' | 'save' | null>(null);
  const url = sharePageUrl(card, window.location.origin);
  const fileName = `gymmigo-fitness-card-${card.fitness_card.card_code}.png`;

  const makeImage = async () => {
    const canvas = await drawCardImage(imageModel(card, categoryLabel), { qr: qrRef.current, avatarUrl: card.person.avatar_url });
    return canvasToBlob(canvas);
  };
  const shareImage = async () => {
    setBusy('share');
    try {
      const res = await shareOrSaveImage(await makeImage(), fileName, `${card.fitness_card.share_text}`.replace(card.fitness_card.share_url, url));
      if (res === 'saved') toast({ tone: 'success', title: 'Card image saved', message: 'Add it to your Instagram or WhatsApp story.' });
    } catch {
      toast({ tone: 'error', title: 'Couldn’t make the image' });
    } finally {
      setBusy(null);
    }
  };
  const saveStory = async () => {
    setBusy('save');
    try {
      saveImage(await makeImage(), fileName);
      toast({ tone: 'success', title: 'Card image saved' });
    } catch {
      toast({ tone: 'error', title: 'Couldn’t make the image' });
    } finally {
      setBusy(null);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ tone: 'success', title: 'Card link copied' });
    } catch {
      toast({ tone: 'error', title: 'Couldn’t copy the link' });
    }
  };
  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${card.person.name} on Gymmigo`, url });
        return;
      } catch (e) {
        if ((e as Error)?.name === 'AbortError') return;
      }
    }
    copy();
  };
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${card.person.name} on Gymmigo: my Universal Fitness Card. ${url}`)}`;

  return (
    <div className={layout === 'row' ? 'flex flex-wrap gap-2' : 'flex flex-col gap-2'}>
      {/* Off-screen QR the Story image is painted from. */}
      <span aria-hidden className="pointer-events-none fixed -left-[9999px] top-0">
        <QRCodeCanvas ref={qrRef} value={card.fitness_card.share_url} size={384} marginSize={1} fgColor="#131315" />
      </span>
      {layout === 'full' ? (
        <>
          <Button label="Share to Story" icon={ImageIcon} onClick={shareImage} loading={busy === 'share'} fullWidth />
          <div className="grid grid-cols-2 gap-2">
            <Button label="WhatsApp" icon={MessageCircle} variant="secondary" href={whatsapp} target="_blank" />
            <Button label="Save image" icon={Download} variant="secondary" onClick={saveStory} loading={busy === 'save'} />
            <Button label="Share link" icon={Share2} variant="secondary" onClick={shareLink} />
            <Button label="Copy link" icon={Copy} variant="secondary" onClick={copy} />
          </div>
        </>
      ) : (
        <>
          <Button label="Share" icon={Share2} onClick={shareLink} size="sm" />
          <Button label="Copy link" icon={Copy} variant="secondary" onClick={copy} size="sm" />
        </>
      )}
    </div>
  );
}

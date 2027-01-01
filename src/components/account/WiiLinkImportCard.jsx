import { useRef, useState } from 'react';
import { Button, Card, Form } from 'react-bootstrap';
import { toast } from 'react-toastify';

export default function WiiLinkImportCard() {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef();

  const upload = async (event) => {
    event.preventDefault();
    setBusy(true);

    const body = new FormData();
    body.append('file', file);

    try {
      const response = await fetch('/api/account/wiilink-import', {
        method: 'POST',
        body,
      });
      const result = await response.json();

      if (response.ok) {
        toast.success(
          `Games added: ${result.imported}. Already on your RiiTag: ${result.existing}. Left out: ${result.skipped}.`
        );
        setFile(null);
        input.current.value = '';
      } else {
        toast.error(result.error);
      }
    } catch {
      toast.error('An error occured, please try again later.');
    }

    setBusy(false);
  };

  return (
    <Card className="mb-3" bg="secondary" text="light">
      <Card.Header className="h5">Import from WiiLink</Card.Header>
      <Card.Body>
        <p>
          If your Wii reports play time through WiiLink&apos;s Nintendo Channel,
          you can add those games to your RiiTag. On{' '}
          <a
            href="https://checkout.wiilink.ca/private/takeout"
            target="_blank"
            rel="noopener noreferrer"
          >
            WiiLink Check Out
          </a>
          , export &quot;Time Played&quot; under Takeout, then upload the ZIP
          file here.
        </p>
        <Form onSubmit={upload} className="d-flex gap-1 flex-column">
          <Form.Control
            ref={input}
            type="file"
            accept=".zip,.csv"
            aria-label="Takeout file"
            onChange={(event) => setFile(event.currentTarget.files[0] ?? null)}
          />
          <Button variant="success" type="submit" disabled={!file || busy}>
            {busy ? 'Importing...' : 'Import games'}
          </Button>
        </Form>
        <Form.Text className="text-light">
          Only games you don&apos;t have yet are added. Imports give no coins
          and don&apos;t count towards the leaderboard. The file isn&apos;t
          kept.
        </Form.Text>
      </Card.Body>
    </Card>
  );
}

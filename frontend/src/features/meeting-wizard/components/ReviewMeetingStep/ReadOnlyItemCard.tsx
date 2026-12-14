import { Card, CardContent, Typography } from '@eleks-ui/components';
import { EvidenceBlock } from './EvidenceBlock';

interface ReadOnlyField {
  label: string;
  value: string | null | undefined;
}

interface ReadOnlyItemCardProps {
  title: string;
  fields: ReadOnlyField[];
  evidenceQuote: string;
}

export const ReadOnlyItemCard = ({
  title,
  fields,
  evidenceQuote,
}: ReadOnlyItemCardProps) => (
  <Card variant="outlined">
    <CardContent>
      <Typography variant="subtitle1" sx={{ mb: 1.5, wordBreak: 'break-word' }}>
        {title}
      </Typography>
      {fields.map((field) => {
        if (field.value == null || field.value.trim().length === 0) {
          return null;
        }

        return (
          <Typography
            key={field.label}
            variant="body2"
            sx={{ mb: 1, whiteSpace: 'pre-wrap' }}
          >
            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
            >
              {field.label}:{' '}
            </Typography>
            {field.value}
          </Typography>
        );
      })}
      <EvidenceBlock quote={evidenceQuote} />
    </CardContent>
  </Card>
);

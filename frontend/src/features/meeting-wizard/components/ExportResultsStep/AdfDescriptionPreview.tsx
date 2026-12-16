import { Fragment } from 'react';
import { Box, Stack, Typography } from '@eleks-ui/components';
import type {
  AdfBlockNode,
  AdfDocument,
  AdfInlineNode,
  AdfParagraphNode,
} from '../../helpers/buildJiraIssueDescription';

interface AdfDescriptionPreviewProps {
  document: AdfDocument;
}

const renderInlineNodes = (nodes: AdfInlineNode[]) =>
  nodes.map((node, index) => {
    if (node.type === 'hardBreak') {
      return <br key={index} />;
    }

    const isBold = node.marks?.some((mark) => mark.type === 'strong');
    const isItalic = node.marks?.some((mark) => mark.type === 'em');

    if (isBold) {
      return (
        <Box key={index} component="strong" sx={{ fontWeight: 600 }}>
          {node.text}
        </Box>
      );
    }

    if (isItalic) {
      return (
        <Box key={index} component="em">
          {node.text}
        </Box>
      );
    }

    return <Fragment key={index}>{node.text}</Fragment>;
  });

const renderParagraph = (paragraph: AdfParagraphNode, key: number) => (
  <Typography key={key} variant="body2" color="text.primary">
    {renderInlineNodes(paragraph.content)}
  </Typography>
);

const renderBlockNode = (node: AdfBlockNode, index: number) => {
  switch (node.type) {
    case 'heading':
      return (
        <Typography
          key={index}
          variant="caption"
          component="h4"
          fontWeight={700}
          color="text.secondary"
          sx={{ textTransform: 'uppercase', letterSpacing: 0.4, pt: index > 0 ? 0.5 : 0 }}
        >
          {node.content.map((item) => item.text).join('')}
        </Typography>
      );

    case 'paragraph':
      return renderParagraph(node, index);

    case 'bulletList':
      return (
        <Stack
          key={index}
          component="ul"
          spacing={0.5}
          sx={{ m: 0, pl: 2.5 }}
        >
          {node.content.map((listItem, itemIndex) => (
            <Box key={itemIndex} component="li">
              <Stack spacing={0.25}>
                {listItem.content.map((paragraph, pIndex) =>
                  renderParagraph(paragraph, pIndex),
                )}
              </Stack>
            </Box>
          ))}
        </Stack>
      );

    case 'blockquote':
      return (
        <Box
          key={index}
          component="blockquote"
          sx={{
            m: 0,
            pl: 1.5,
            borderLeft: 3,
            borderColor: 'divider',
            color: 'text.secondary',
          }}
        >
          <Stack spacing={0.5}>
            {node.content.map((paragraph, pIndex) =>
              renderParagraph(paragraph, pIndex),
            )}
          </Stack>
        </Box>
      );
  }
};

export const AdfDescriptionPreview = ({
  document,
}: AdfDescriptionPreviewProps) => {
  if (document.content.length === 0) {
    return null;
  }

  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        bgcolor: 'action.hover',
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Stack spacing={0.75}>
        {document.content.map((node, index) => renderBlockNode(node, index))}
      </Stack>
    </Box>
  );
};

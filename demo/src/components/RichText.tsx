import { Fragment } from 'react';

/** The most characters of inline code that fit on one line of the narrowest phone. */
const ONE_LINE = 28;

/** Renders `backticked` spans as inline code. Everything else is plain text. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, index) => (
        // eslint-disable-next-line @eslint-react/no-array-index-key -- static text, never reordered
        <Fragment key={index}>
          {/* Odd segments sit between a pair of backticks. */}
          {index % 2 === 1 ? (
            <code className={part.length > ONE_LINE ? 'site-long' : undefined}>{part}</code>
          ) : (
            part
          )}
        </Fragment>
      ))}
    </>
  );
}

export default RichText;

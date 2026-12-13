const DANGEROUS_PREVIEW_SELECTOR = 'script, iframe, object, embed';
const CODE_BLOCK_SELECTOR = 'pre, code';
const DANGEROUS_PREVIEW_URL_ATTRIBUTES = ['src', 'href'] as const;
const DANGEROUS_PREVIEW_URL_PROTOCOLS = ['javascript:', 'vbscript:', 'file:'];
const DANGEROUS_PREVIEW_DATA_PROTOCOL = 'data:';
const DANGEROUS_PREVIEW_DATA_IMAGE_PREFIX = 'data:image/';
const DANGEROUS_PREVIEW_ATTRIBUTE_NAMES = ['srcdoc'] as const;
const DANGEROUS_PREVIEW_ATTRIBUTE_PREFIXES = ['on'] as const;

const includesAttribute = (values: readonly string[], attributeName: string) => values.includes(attributeName);

const isDangerousUrlValue = (attributeName: string, attributeValue: string) => {
  if (!includesAttribute(DANGEROUS_PREVIEW_URL_ATTRIBUTES, attributeName)) {
    return false;
  }

  if (attributeValue.startsWith(DANGEROUS_PREVIEW_DATA_PROTOCOL)) {
    return !attributeValue.startsWith(DANGEROUS_PREVIEW_DATA_IMAGE_PREFIX);
  }

  return DANGEROUS_PREVIEW_URL_PROTOCOLS.some((protocol) => attributeValue.startsWith(protocol));
};

const shouldRemovePreviewAttribute = (attributeName: string, attributeValue: string) => {
  if (
    DANGEROUS_PREVIEW_ATTRIBUTE_PREFIXES.some((prefix) => attributeName.startsWith(prefix)) ||
    includesAttribute(DANGEROUS_PREVIEW_ATTRIBUTE_NAMES, attributeName)
  ) {
    return true;
  }

  return isDangerousUrlValue(attributeName, attributeValue);
};

const removeDangerousPreviewAttribute = (element: Element, attribute: Attr) => {
  const attributeName = attribute.name.toLowerCase();
  const attributeValue = attribute.value.trim().toLowerCase();

  if (shouldRemovePreviewAttribute(attributeName, attributeValue)) {
    element.removeAttribute(attribute.name);
  }
};

/**
 * Code examples (pre/code blocks) legitimately display <script>/<iframe>/…
 * markup. Removing those elements would silently erase the example, so turn
 * them into plain text first (their inner content becomes inert text). Blocks
 * outside pre/code are still removed outright below.
 */
const textifyCodeBlockDangerousElements = (root: ParentNode) => {
  root.querySelectorAll(CODE_BLOCK_SELECTOR).forEach((block) => {
    block.querySelectorAll(DANGEROUS_PREVIEW_SELECTOR).forEach((element) => {
      element.replaceWith(element.ownerDocument.createTextNode(element.textContent ?? ''));
    });
  });
};

export const sanitizeElementTree = (root: ParentNode) => {
  textifyCodeBlockDangerousElements(root);

  root.querySelectorAll(DANGEROUS_PREVIEW_SELECTOR).forEach((element) => {
    element.remove();
  });

  root.querySelectorAll('*').forEach((element) => {
    Array.from(element.attributes).forEach((attribute) => {
      removeDangerousPreviewAttribute(element, attribute);
    });
  });
};

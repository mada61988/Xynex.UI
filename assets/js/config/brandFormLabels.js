/**
 * brandFormLabels.js
 * English label dictionary and descriptive help texts for brand schema forms.
 */

export const BRAND_FORM_LABELS = {
  // --- Section 2: brand_identity ---
  'brandName': {
    label: 'Brand Name',
    help: 'The public business or brand storefront name used by Sara AI in conversations.',
    placeholder: 'e.g. Luxe Apparel'
  },
  'assistantName': {
    label: 'AI Assistant Name',
    help: 'The persona name your assistant will introduce itself with (e.g. Sara).',
    placeholder: 'e.g. Sara'
  },
  'assistantGender': {
    label: 'Assistant Gender',
    help: 'Used for grammatical gender alignment in Arabic and conversational tone.',
    options: {
      'female': 'Female (Sara)',
      'male': 'Male'
    }
  },
  'tone': {
    label: 'Conversation Tone',
    help: 'Style of customer interactions in social DM conversations.',
    options: {
      'friendly': 'Friendly & Conversational (Default)',
      'formal': 'Formal & Professional',
      'playful': 'Playful & Casual'
    }
  },

  // --- Section 3: welcome_message ---
  'coreMessage': {
    label: 'Core Greeting Message',
    help: 'The introductory message Sara AI sends to customers when they first reach out in DMs.',
    placeholder: 'e.g. Welcome to Luxe Apparel! How can I help you find your perfect outfit today?'
  },

  // --- Section 4: brand_knowledge ---
  // Store presence
  'store': {
    label: 'Store Location & Presence',
    help: 'Specify whether you have a physical retail store or operate exclusively online.'
  },
  'store.hasPhysicalStore': {
    label: 'Physical Retail Store',
    help: 'Enable if you have physical brick-and-mortar storefronts customers can visit.'
  },
  'store.details': {
    label: 'Store description',
    help: 'Store description or branch addresses (optional, otherwise we write it for you).',
    placeholder: 'e.g. Main branch at 123 Fashion Ave, Cairo. Open daily 10 AM - 10 PM.'
  },

  // Shipping policies
  'shipping': {
    label: 'Shipping & Delivery Rules',
    help: 'Specify delivery timeframes, covered territories, and shipping rates.'
  },
  'shipping.regions': {
    label: 'Delivery Regions & Cities',
    help: 'List all countries, governorates, or cities where you offer delivery (at least 1 required).',
    placeholder: 'e.g. Cairo, Giza, Alexandria'
  },
  'shipping.deliveryDaysMin': {
    label: 'Minimum Delivery Days',
    help: 'Fastest expected delivery time in business days.',
    placeholder: 'e.g. 2'
  },
  'shipping.deliveryDaysMax': {
    label: 'Maximum Delivery Days',
    help: 'Maximum expected delivery time in business days (must be >= minimum).',
    placeholder: 'e.g. 5'
  },
  'shipping.feeNote': {
    label: 'Shipping Fee Policy',
    help: 'Summary note on shipping costs (e.g. Flat 50 EGP or Free over 500 EGP).',
    placeholder: 'e.g. Flat rate 50 EGP. Free delivery on orders above 500 EGP.'
  },
  'shipping.details': {
    label: 'Additional Shipping Info',
    help: 'Courier partners, tracking info, or special delivery notes (optional).',
    placeholder: 'e.g. Delivered via Bosta. Tracking number sent via SMS.'
  },

  // Returns & exchanges
  'returns': {
    label: 'Returns & Exchange Policy',
    help: 'Define if returns are accepted and the eligible timeframe.'
  },
  'returns.allowed': {
    label: 'Allow Returns & Exchanges',
    help: 'Enable if customers can request returns or exchanges for purchased products.'
  },
  'returns.windowDays': {
    label: 'Return Window (Days)',
    help: 'Number of calendar days allowed for return or exchange requests (required if returns allowed).',
    placeholder: 'e.g. 14'
  },
  'returns.details': {
    label: 'Return Policy Details',
    help: 'Conditions for returns: original packaging, receipt required, etc. (optional).',
    placeholder: 'e.g. Items must be unworn with original tags attached.'
  },

  // Custom orders
  'customOrders': {
    label: 'Custom & Tailored Orders',
    help: 'Define whether you accept custom sizing, engravings, or tailored requests.'
  },
  'customOrders.available': {
    label: 'Accept Custom Orders',
    help: 'Enable if you manufacture or customize items on demand.'
  },
  'customOrders.details': {
    label: 'Custom Order Instructions',
    help: 'Lead times, custom deposit requirements, or customization guidelines (optional).',
    placeholder: 'e.g. Custom orders require 50% deposit and take 10 business days.'
  },

  // Payment methods
  'payment': {
    label: 'Payment Methods',
    help: 'Select all payment methods your store supports for DM checkout.'
  },
  'payment.methods': {
    label: 'Accepted Payment Methods',
    help: 'Select at least one payment method available for buyers during social checkout.',
    options: {
      'cod': 'Cash on Delivery (COD)',
      'card': 'Credit / Debit Card (Online)',
      'wallet': 'Mobile Wallet (Vodafone Cash, InstaPay, etc.)',
      'bank_transfer': 'Bank Wire Transfer'
    }
  },

  // FAQs
  'faqs': {
    label: 'Frequently Asked Questions (FAQs)',
    help: 'Common customer questions and answers to equip Sara AI with direct knowledge.'
  },
  'faqs.question': {
    label: 'Question',
    help: 'Customer inquiry question.',
    placeholder: 'e.g. Do you offer international shipping?'
  },
  'faqs.answer': {
    label: 'Answer',
    help: 'Clear, direct answer provided by Sara AI.',
    placeholder: 'e.g. Currently we only ship within Egypt.'
  }
};

// Public website content — transcribed from the old static website
// (cranfield/website/*.html, 17 linked pages; service.html was an unlinked
// LifeSure template leftover with lorem ipsum and is NOT used as content).
// No claims, statistics, testimonials or contact details were invented:
// every sentence below already existed on the old site. Only obvious
// spelling typos were corrected ("Cheif" -> "Chief", "CARRIBEAN" ->
// "Caribbean"); names, figures and the address are kept exactly as old
// and flagged for client confirmation in docs/WEBSITE-PHASE-REPORT.md.

export const SITE = {
  name: "Cranfield Commonwealth Trust Limited",
  shortName: "CCTL",
  incorporated: "Incorporated with Cranfield Commonwealth Solutions INC.",
  incorporatedUpper:
    "INCORPORATED WITH CRANFIELD COMMONWEALTH SOLUTIONS INC.",
  // Exactly as printed on the old site (note the duplicated/garbled
  // postal code — client to confirm the correct form before go-live).
  address:
    "Yorkville, Bay & Bloor, 1200 Bay Street, Suite 202, ON M5R 2A, Toronto Toronto M5R 2A5",
  email: "support@cranfieldcommonwealthtrustltd.com",
  // Printed only in the old contact page footer.
  phone: "(08) 9345 0828",
  footerBlurb:
    "Cranfield Commonwealth Trust is your reliable partner in investment and trust management. Committed to integrity and excellence, we deliver tailored financial solutions designed to protect and grow your wealth. Our expertise covers trust administration, estate planning, and investment management—ensuring a secure and thriving financial future for you and your legacy.",
};

export type WebsiteGroupKey =
  | "shared-ownership-models"
  | "services"
  | "finance";

export interface WebsiteSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface WebsitePage {
  group: WebsiteGroupKey;
  slug: string;
  /** Heading as printed on the old page. */
  title: string;
  /** Label as printed in the old navigation. */
  navLabel: string;
  /** Opening line as printed on the old page. */
  lead: string;
  image: string;
  imageAlt: string;
  sections: WebsiteSection[];
}

export interface WebsiteGroup {
  key: WebsiteGroupKey;
  title: string;
  href: string;
  /** Intro assembled only from sentences on the old overview page. */
  intro: string[];
}

export const GROUPS: WebsiteGroup[] = [
  {
    key: "shared-ownership-models",
    title: "Shared Ownership Models",
    href: "/shared-ownership-models",
    intro: [
      "Our expertise spans all types of developments—from timeshares and fractional ownership to mixed-use resorts and ultra-exclusive private residence clubs.",
      "Our goal is simple: to ensure every development is easy to manage, seamless to operate, and a hassle-free vacation experience for all.",
    ],
  },
  {
    key: "services",
    title: "Services",
    href: "/services",
    intro: [
      "Streamlined operational and back-office services designed to simplify processes, reduce administrative costs, and enhance customer retention and service quality.",
      "Robust IT systems and software solutions—designed for ease of administration by resort staff and seamless use by consumers.",
    ],
  },
  {
    key: "finance",
    title: "Finance",
    href: "/finance",
    intro: [
      "Proven financial services and eCommerce platforms for efficient sales and maintenance fee collection in multiple currencies, with support in securing consumer financing options.",
      "Reliable trustee services that establish legally and financially compliant infrastructure, ensuring complete consumer protection.",
    ],
  },
];

const IMG = {
  opera: "/website/opera.jpg",
  operaLandscape: "/website/opera-landscape.jpg",
  cityline: "/website/cityline.jpg",
  europe: "/website/europe.jpg",
  asiaCity: "/website/asia-city.jpg",
};

export const PAGES: WebsitePage[] = [
  // ---------------------------------------------------------- Shared models
  {
    group: "shared-ownership-models",
    slug: "fractional-ownership",
    title: "Fractional Ownership",
    navLabel: "Fractional Ownership",
    lead: "Many top resort brands now incorporate fractional ownership into their offerings, enhancing choice and boosting overall business performance.",
    image: IMG.operaLandscape,
    imageAlt: "Resort destination served by Cranfield Commonwealth Trust",
    sections: [
      {
        heading: "Fractional ownership offers key benefits, including:",
        bullets: [
          "Maximize profitability",
          "Enhance customer loyalty",
          "Boost year-round occupancy levels",
          "Attract new customers seeking the benefits of ownership without the hassle of managing a second home.",
        ],
        paragraphs: [
          "CCTL's legal frameworks are perfectly designed to support fractional ownership products, offering a broad range of benefits to both developers and consumers.",
        ],
      },
      {
        heading: "How it works",
        paragraphs: [
          "In its simplest form, a luxury property is sold as a club membership, divided into segments of 1/4, 1/8, or 1/16. This allows purchasers to enjoy an annual fixed or rotating term of use, along with full access to all amenities. A one-time purchase fee is required to acquire the fractional ownership, in addition to an annual fee that covers property maintenance and amenity costs.",
          "The method of acquiring a fraction can vary based on the property's location and the developer's long-term goals. The most common options include:",
        ],
        bullets: [
          "A club membership",
          "A deeded interest",
          "Ownership through a company limited by shares or guarantee",
        ],
      },
      {
        paragraphs: [
          "The most popular and successful fractional model, based on sales performance, targets consumers seeking annual access to a property with a planned exit. The consumer purchases for a fixed term (e.g., 10 or 15 years), while CCTL holds the legal title to the property in trust on behalf of the fractional owners.",
          "At the end of the fixed term, CCTL facilitates the sale of the entire property on the open market. Once sold, the fractional owner receives their proportionate share of the net proceeds, distributed by CCTL.",
        ],
      },
    ],
  },
  {
    group: "shared-ownership-models",
    slug: "timeshare-resorts-clubs",
    title: "Timeshare Resorts & Clubs",
    navLabel: "Timeshare Resorts & Clubs",
    lead: "The timeshare industry generates over $7.5 billion in annual revenue.",
    image: IMG.cityline,
    imageAlt: "City skyline at a shared ownership resort destination",
    sections: [
      {
        paragraphs: [
          "Today, vacation ownership (timeshare) is a key segment of the travel and leisure industry, with over 6.2 million families vacationing at 5,300 resorts globally. As a result, many leading hotel brands view this product as an ideal opportunity to:",
        ],
        bullets: [
          "Offer more diverse consumer choices",
          "Attract and retain new customers, while",
          "Enhance business performance",
        ],
      },
      {
        paragraphs: [
          "CCTL offers the perfect frameworks to support timeshare product sales, providing developers and consumers with a comprehensive range of services.",
        ],
      },
      {
        heading: "How it works",
        paragraphs: [
          "Timeshare can be purchased in various ways worldwide. Essentially, when a consumer buys a timeshare, they are securing future vacations and leisure time. The purchase fee varies based on accommodation standards, location, scheme duration, and available services. Additionally, an annual maintenance fee covers resort upkeep and ongoing management.",
          "Driven by consumer demand for flexibility, today's timeshare products have become more sophisticated, offering a range of options such as fixed weeks, points, floating time, split weeks, alternate-year usage, and apartment choices.",
        ],
      },
      {
        heading:
          "CCTL plays a key role at multiple levels, providing essential support to timeshare businesses by:",
        bullets: [
          "Enhancing sales performance",
          "Lowering administrative costs",
          "Supporting continuous resort management",
        ],
      },
    ],
  },
  {
    group: "shared-ownership-models",
    slug: "points-clubs",
    title: "Points Clubs",
    navLabel: "Points Clubs",
    lead: "Holiday Clubs, or Points Clubs, provide highly flexible access to multiple resorts, with usage subject to reservation priorities and specific rules.",
    image: IMG.europe,
    imageAlt: "European resort destination",
    sections: [
      {
        paragraphs: [
          "The principles of timeshare and fractional ownership remain the same—the consumer buys future vacations based on their needs and intended usage. With a Vacation Club or Points Club, the consumer holds a membership that allows them to exchange the value of their points for vacations at various resorts owned by the developer.",
          "These clubs are becoming increasingly popular as a way for developers to enhance the vacation ownership product, offering consumers an ownership interest in real property or a usage right, along with multi-site flexibility. Hotel owners and operators often view membership clubs as a strategic opportunity to diversify their offerings and generate upfront revenue streams.",
        ],
      },
      {
        heading:
          "CCTL is perfectly positioned to support your Points Club. We can collaborate with you to:",
        bullets: [
          "Boost sales performance",
          "Reducing administrative costs",
          "Assist with ongoing resort management",
        ],
      },
    ],
  },
  {
    group: "shared-ownership-models",
    slug: "mixed-use-developments",
    title: "Mixed Use Developments",
    navLabel: "Mixed Use Developments",
    lead: "Mixed-use developments integrate traditional hotel operations with shared ownership models, such as timeshare or fractional ownership.",
    image: IMG.asiaCity,
    imageAlt: "Asia Pacific city destination",
    sections: [
      {
        paragraphs: [
          "Resort developers can leverage CCTL's expertise in creating strong, reliable legal frameworks that enhance the consumer experience and support seamless ongoing ownership.",
        ],
      },
    ],
  },
  {
    group: "shared-ownership-models",
    slug: "condo-hotel",
    title: "Condo Hotel",
    navLabel: "Condo Hotel",
    lead: "Condo hotels offer the comfort of a luxury home combined with the premium services typically found in a top-tier hotel.",
    image: IMG.opera,
    imageAlt: "Landmark resort destination",
    sections: [
      {
        paragraphs: [
          "CCTL's legal frameworks are perfectly designed to support condo hotels, offering a wide range of benefits to both developers and consumers.",
        ],
      },
      {
        heading: "How it works",
        paragraphs: [
          "A condo hotel provides the initial investor with full ownership of a hotel room or suite, allowing for personal use (typically 4–6 weeks per year) while participating in an organized rental program. Revenue is largely driven by hotel charges, with developers retaining a significant number of hotel rooms.",
          "This financial model is highly effective for businesses in the hotel industry. Condo hotel projects can secure 70-75% retrospective funding, enabling rapid construction and quick equity removal.",
        ],
      },
    ],
  },
  {
    group: "shared-ownership-models",
    slug: "private-residence-clubs",
    title: "Private Residence Clubs",
    navLabel: "Private Residence Clubs",
    lead: "Private Residence Clubs (PRC) generally come in two main forms: equity-based and non-equity-based.",
    image: IMG.operaLandscape,
    imageAlt: "Exclusive private residence destination",
    sections: [
      {
        paragraphs: [
          "The choice between the two models depends on which best aligns with your business objectives, target market demographics, and resort location.",
          "CCTL offers unmatched expertise and guidance in developing the right legal infrastructure and back-office support services, ensuring your Private Residence or Destination Club is optimized for both operators and clients.",
          "Contact us today to explore the wide range of benefits we can provide.",
        ],
      },
      {
        heading: "How it works",
        paragraphs: [
          "For a one-time membership fee and annual management fee, consumers gain access to multiple weeks or fractions in a single luxury resort or a portfolio of exclusive private residences, often in prime locations. Where possible, these memberships offer exchange opportunities within the same club brand. Additional premium services, such as private concierges, maid, and butler services, are often included.",
        ],
      },
    ],
  },

  // --------------------------------------------------------------- Services
  {
    group: "services",
    slug: "flexible-legal-structures",
    title: "Flexible Legal Structures",
    navLabel: "Flexible Legal Structures",
    lead: "No matter where your shared ownership development is located, selecting the right legal structure from the start is crucial for long-term success. The structure must be robust, flexible, and efficient, streamlining resort operations and maximizing profitability.",
    image: IMG.cityline,
    imageAlt: "City skyline at a shared ownership resort destination",
    sections: [
      {
        paragraphs: [
          "Whether it's a simple fixed-week timeshare model, a quarter-share fractional property, or a more complex Private Residence Club, the quality of the structure should be central to strategic and financial planning. Here are key considerations for creating the most effective structure:",
        ],
        bullets: [
          "Is it easy to administer, enabling you to concentrate on sales and marketing?",
          "Can it operate across multiple jurisdictions, supporting both horizontal and vertical growth?",
          "Can it adapt to various product offerings, such as fixed week/fixed apartment, fixed week/floating apartment, split weeks, points, fractions, PRCs, and more?",
          "Will sales closure costs be minimized, making it easier for buyers to say ‘yes’?",
          "Can property quality standards be more easily maintained over the long term?",
        ],
      },
      {
        heading: "That's where CCTL steps in..",
        paragraphs: [
          "With over 30 years of experience designing custom legal structures for more than 300 resort developments worldwide, CCTL offers clients unmatched expertise, delivering numerous benefits, including:",
        ],
        bullets: [
          "A proven system that can be easily and cost-effectively implemented internationally.",
          "Enhancing the sales process by providing high levels of consumer protection.",
          "Simplifying the management of an exit strategy when selling all or part of your business.",
          "Recognized by top industry service providers, including exchange companies and banks.",
          "The sales closure process is straightforward and cost-effective.",
          "A simple process for issuing owner/member certificates, handling upgrades, and managing re-sales.",
          "Quicker repossession process for delinquent maintenance fees.",
          "More cost-effective and enhances inventory recycling efficiency.",
          "Property quality standards are more easily maintained over time.",
          "Ensures agreements are established upfront before funds are distributed, preventing future disagreements and disputes.",
        ],
      },
      {
        paragraphs: [
          "Dividing a property into fractions can be complex and costly, with local legislation sometimes lacking provisions for this. CCTL offers various structures to simplify the process of developing a fractional ownership model, making it:",
        ],
        bullets: [
          "Simpler to manage over the long term.",
          "More cost-effective to operate.",
          "When an owner decides to sell their fraction, the associated costs and taxes are minimal.",
        ],
      },
      {
        paragraphs: [
          "With our extensive experience in the international fractional market, we help you choose the best option for your needs. Everything we do is customized to suit you. From escrow, stakeholder, and trustee services to financial services and systems integration, CCTL offers tailor-made solutions to support your business goals.",
          "\"With the CCTL fractional product, a property is typically divided into fractions ranging from two to thirteen weeks (quarter-shares). Owners of larger fractions often enjoy fixed week occupancy each year, with the remaining time rotating annually. Fractional structures can be established in perpetuity or for a fixed term, such as 15, 20, or 50 years, depending on the developer's commercial objectives.",
          "\"Typically, the legal title to the property being fractioned is held by a company, owned and managed by CCTL as trustee for the benefit of the fractional owners. Owners obtain their fractional title through the trustee, governed by a set of rules and a deed of trust. This provides the same level of protection and security as an individual registered leasehold title.",
          "The country in which the property is located determines the legal title granted to the company. In the UK, this could be a freehold or long leasehold title if the fraction is purchased in perpetuity, or a shorter leasehold title for fractions with a fixed term, such as 10 or 20 years. For fixed-term fractions, a mechanism can be established where, upon the termination of the fixed usage rights, the trustee sells the property and distributes any net proceeds to the fractional owners registered at the time of termination.",
        ],
      },
      {
        heading: "The short-term fractional structure",
        paragraphs: [
          "One of the newest offerings is the 'limited life' fraction (e.g., 10 years), also known as the 'Short Term Fractional.' At the end of the usage term, the property is sold on the open market as a whole freehold property. The net proceeds from the sale are distributed among the fractional owners. This concept offers two major advantages for the buyer:",
        ],
        bullets: [
          "Enjoy a decade of vacation use, saving money on future holidays.",
          "The money invested in the property could potentially generate a return when the project concludes.",
        ],
      },
      {
        paragraphs: [
          "The typical fraction length is one to two weeks, with the property likely located in a Mediterranean beach resort where real estate costs are relatively low.",
        ],
      },
    ],
  },
  {
    group: "services",
    slug: "system-integration-software",
    title: "System Integration and Software",
    navLabel: "System Integration Software",
    lead: "Our experts have developed a range of software packages tailored specifically for the shared ownership industry.",
    image: IMG.asiaCity,
    imageAlt: "Asia Pacific city destination",
    sections: [
      {
        paragraphs: [
          "We can integrate with your existing systems to provide the technology needed to update your IT infrastructure.",
          "Key benefits include:",
        ],
        bullets: [
          "No duplicate entries",
          "Increased administrative efficiency through systems integration.",
          "Customized, branded web pages for your project with automatic data transfer.",
          "User-friendly online reservation technology for both consumers and resort personnel.",
          "Enhanced customer service",
          "Robust IT infrastructure with 24/7 technical support.",
          "24/7 disaster recovery system in place.",
          "Enhanced back-office efficiency through automation of manual tasks.",
        ],
      },
    ],
  },
  {
    group: "services",
    slug: "secure-ecommerce-collection",
    title: "Secure E-Commerce Collection - Cardscape®",
    navLabel: "Secure Ecommerce Collection",
    lead: "Cardscape® is CCTL's proprietary e-commerce platform, specifically designed to handle and process card payments for the Shared, Vacation, and Fractional Ownership industries.",
    image: IMG.europe,
    imageAlt: "European resort destination",
    sections: [
      {
        paragraphs: [
          "This advanced system offers a fully PCI-compliant, web-based service that ensures secure online credit and debit card authorization with optimal speed, reliability, and security.",
          "Supporting all major currencies, Cardscape® enables consumers to purchase your product from anywhere in the world, making it ideal for the efficient collection of:",
        ],
        bullets: [
          "Sales proceeds",
          "Rental income",
          "Membership and maintenance fees, both online and on-site at the resort",
          "On-site food and beverage payments, along with other revenue-generating services.",
        ],
      },
      {
        heading: "Benefits of Cardscape® include:",
        bullets: [
          "Processes card transactions in real-time",
          "Accelerates your cash flow",
          "Automatically transfers the proceeds to the resort's bank account.",
          "Provides real-time transactional data to track sales volumes, success rates, and maintenance fee collections",
          "Reduces paperwork by handling financed sales at the point of sale",
          "Can be integrated with other CCTL services, such as escrow banking",
          "Hosted and maintained by CCTL, requiring no local hardware or software",
          "Includes a regular installment collection system to manage annual, monthly, or weekly global payments for all payment types",
          "CCTL offers a comprehensive range of reports to help you manage the process efficiently",
        ],
      },
      {
        paragraphs: [
          "CCTL can seamlessly integrate Cardscape® into any existing system or process, hosting secure web pages and eliminating the need for costly security certificates. As a cloud-based solution, Cardscape® is accessible from any internet-enabled device.",
        ],
      },
    ],
  },
  {
    group: "services",
    slug: "management-fee-collection",
    title: "Management Fee Collection",
    navLabel: "Management Fee Collection",
    lead: "CCTL manages the entire process for collecting management fees, ensuring you receive payments quickly and efficiently, while maintaining a positive customer experience.",
    image: IMG.operaLandscape,
    imageAlt: "Resort destination served by Cranfield Commonwealth Trust",
    sections: [
      {
        paragraphs: [
          "\"Our proven approach, backed by years of experience, emphasizes the importance of clear communication. We can also advise on consumer payment incentives and implement measures to help you save on unnecessary costs.",
          "These include:",
        ],
        bullets: [
          "Generation of invoices in all major languages, customized to meet your collection criteria (e.g., early payment discounts) with tailored styling and inclusion of any necessary marketing materials",
          "Data cleansing before invoice issuance, reducing returned mail costs and enhancing the member experience",
          "A multi-currency collection service, available online if needed",
          "Direct debit (regular installment) collections for UK customers",
          "Installment collections via credit and debit cards for international customers",
          "Timely reporting, with quick and accurate notifications of outstanding fees, enabling effective debtor management",
        ],
      },
    ],
  },
  {
    group: "services",
    slug: "resale-stakeholder-services",
    title: "Resale and Stakeholder Services",
    navLabel: "Resale Stakeholder Services",
    lead: "As the shared ownership market has evolved, so has the resale market. CCTL offers a professional, independent stakeholder service for resale companies, club committees, and private individuals.",
    image: IMG.opera,
    imageAlt: "Landmark resort destination",
    sections: [
      {
        paragraphs: [
          "We can hold resale funds in escrow until all necessary paperwork is completed, ensuring security, credibility, and simplicity for any resale program.",
        ],
      },
    ],
  },

  // ---------------------------------------------------------------- Finance
  {
    group: "finance",
    slug: "escrow-services",
    title: "Escrow Services",
    navLabel: "Escrow Services",
    lead: "Purchasing a vacation home has long been a dream for many, and buying into a shared ownership project is often viewed as the ideal solution.",
    image: IMG.operaLandscape,
    imageAlt: "Resort destination served by Cranfield Commonwealth Trust",
    sections: [
      {
        paragraphs: [
          "Today’s buyers are naturally risk-averse, so developers must offer reassurance by ensuring that funds are held in an escrow bank account if selling off-plan or during construction. An escrow is a contractual agreement where funds are received on behalf of third parties, such as the property buyer, and distributed according to the terms of the agreement.",
          "As an independent and trusted third party, CCTL offers developers specialized support and advice, including setting up and managing escrow accounts. Purchase funds are received, held, and disbursed by CCTL only once the relevant conditions are met. If these conditions are not fulfilled, CCTL can refund the monies to the purchasers.",
        ],
      },
      {
        heading: "Benefits of utilizing CCTL's escrow services:",
        bullets: [
          "Offers robust fraud protection with high-level security for consumers, developers, sales teams, management companies, and third parties",
          "Guarantees that all necessary agreements are finalized before fund distribution",
          "Fast and dependable fund distribution services.",
          "Enhances the credibility of the sales process.",
          "Boosts consumer confidence",
        ],
      },
    ],
  },
  {
    group: "finance",
    slug: "consumer-credit-administration",
    title: "Consumer Credit Administration",
    navLabel: "Consumer Credit Administration",
    lead: "Offering in-house consumer financing is crucial for closing sales.",
    image: IMG.cityline,
    imageAlt: "City skyline at a shared ownership resort destination",
    sections: [
      {
        paragraphs: [
          "CCTL offers a complete turnkey solution for resort developers, including compliant documentation, enabling you to provide customized financing options to your consumers.",
          "This service offers several valuable benefits, including:",
        ],
        bullets: [
          "Higher sales conversion rates",
          "Lower sales costs",
          "Enhanced profitability",
        ],
      },
      {
        paragraphs: [
          "Achieve all of this without the need for expensive infrastructure or additional administrative overhead.",
          "CCTL facilitates consumer finance by handling payment transfers to financial institutions, managing loan book assignments to banks, and overseeing loan administration for developers. This service can be outsourced or managed in-house.",
          "Key benefits include:",
        ],
        bullets: [
          "Customizable loan options",
          "Instant alerts for repayment delinquencies",
          "Faster cash flow acceleration",
          "Our expert team manages consumer finance on your behalf",
          "Finance options that enhance your sales value",
        ],
      },
      {
        paragraphs: [
          "In the long run, as you build your customer portfolio, you can unlock valuable capital by selling loan assets. This provides an additional funding source, accelerates cash flow, and offers more flexible loan terms.",
        ],
      },
    ],
  },
  {
    group: "finance",
    slug: "consumer-finance",
    title: "Consumer Finance",
    navLabel: "Consumer Finance",
    lead: "Offering consumer finance can significantly boost your sales, enabling customers to pay for products in easy instalments.",
    image: IMG.europe,
    imageAlt: "European resort destination",
    sections: [
      {
        paragraphs: [
          "CCTL has partnered with independent finance companies for years, developing a strong consumer protection system that simplifies and enhances the reliability of obtaining consumer finance from independent lenders across multiple jurisdictions.",
          "Key advantages include:",
        ],
        bullets: [
          "Finance options that enhance the value of your sales",
          "Improved cash flow acceleration",
        ],
      },
    ],
  },
];

export function pagesInGroup(group: WebsiteGroupKey): WebsitePage[] {
  return PAGES.filter((p) => p.group === group);
}

export function findPage(
  group: WebsiteGroupKey,
  slug: string,
): WebsitePage | undefined {
  return PAGES.find((p) => p.group === group && p.slug === slug);
}

export function pageHref(page: WebsitePage): string {
  return `/${page.group}/${page.slug}`;
}

// ------------------------------------------------------------------- Home
export const HOME = {
  heroTitle: "Cranfield Commonwealth Trust Limited",
  heroKicker: SITE.incorporatedUpper,
  aboutHeading: "About CCTL",
  aboutLead:
    "As a premier provider of business solutions and legal frameworks for resort developments, we empower the vacation ownership industry with innovative tools that enhance efficiency, increase appeal, and drive profitability.",
  aboutParagraphs: [
    "Managing over £2.5 billion in property assets, we collaborate with businesses of all sizes worldwide—from leading global brands to emerging operators embarking on their journey to success.",
    "Every solution we provide is tailored to your unique needs.",
    "Let us help turn your vision into reality.",
  ],
  regionsIntro:
    "Discover how CCTL can support the development of a top-tier infrastructure for your fractional or shared ownership resort by selecting your region below.",
  regions: [
    { name: "Europe", image: "/website/europe-map.png", alt: "Europe" },
    {
      name: "Americas & the Caribbean",
      image: "/website/americas-map.png",
      alt: "Americas & the Caribbean",
    },
    {
      name: "Asia Pacific",
      image: "/website/asia-map.png",
      alt: "Asia Pacific",
    },
  ],
  // Figures exactly as stated on the old home/overview pages.
  stats: [
    { value: "£2.5 billion", label: "in property assets managed" },
    { value: "25+ years", label: "of industry experience" },
    { value: "300+", label: "international travel and leisure resorts" },
    { value: "750,000", label: "consumers served worldwide" },
  ],
};

// --------------------------------------------------------------- Overview
export const OVERVIEW = {
  title: "Overview",
  lead: "Leveraging our expertise across Europe, the USA, and Asia-Pacific to deliver exceptional value and strategic insights for our clients.",
  intro:
    "With over 25 years of industry experience, Cranfield Commonwealth Trust Limited is a recognized leader in Shared Leisure services. Our skilled professionals offer expert guidance to new developers, helping them establish the right trust structure, set up operations, and manage essential back-office services for long-term success.",
  paragraphs: [
    "No matter your strategy, location, or business ambitions—big or small—Cranfield Commonwealth Trust Limited provides the invaluable advantage of industry-leading experience.",
    "For over 25 years, we have been a trusted partner in the vacation ownership industry, working with resort developers worldwide to deliver advanced business solutions and adaptable legal frameworks",
    "Partnering with over 300 international travel and leisure resorts, we serve nearly 750,000 consumers worldwide, delivering exceptional experiences and seamless services.",
    "Our expertise spans all types of developments—from timeshares and fractional ownership to mixed-use resorts and ultra-exclusive private residence clubs.",
    "Our goal is simple: to ensure every development is easy to manage, seamless to operate, and a hassle-free vacation experience for all.",
  ],
  capabilities: [
    "Strong legal frameworks that drive sustainable growth, boost profit margins by reducing sales costs, minimize foreclosure expenses, and enhance cash flow.",
    "Reliable trustee services that establish legally and financially compliant infrastructure, ensuring complete consumer protection.",
    "Streamlined operational and back-office services designed to simplify processes, reduce administrative costs, and enhance customer retention and service quality.",
    "Robust IT systems and software solutions—designed for ease of administration by resort staff and seamless use by consumers.",
    "Proven financial services and eCommerce platforms for efficient sales and maintenance fee collection in multiple currencies, with support in securing consumer financing options.",
  ],
  closing:
    "In a highly competitive market, our passion lies in empowering individual businesses to grow and succeed. It's what we do best.",
  teamHeading: "Meet Our Team Members",
  teamKicker: "Our Team",
  // Names/roles/photos exactly as on the old overview page
  // ("Cheif" corrected to "Chief"; "Donovon" kept as printed).
  team: [
    { name: "Ethan Spencer", role: "Chief Executive Officer (CEO)", image: "/website/team/ethan-spencer.jpg" },
    { name: "Wei Zhang", role: "Chief Financial Officer (CFO)", image: "/website/team/wei-zhang.jpg" },
    { name: "Devonte Patel", role: "Office Manager", image: "/website/team/devonte-patel.jpg" },
    { name: "Ajay Malik", role: "IT Manager", image: "/website/team/ajay-malik.jpg" },
    { name: "Monique Harris", role: "Financial Manager/Controller", image: "/website/team/monique-harris.jpg" },
    { name: "Lily Donovon", role: "Marketing Manager", image: "/website/team/lily-donovon.jpg" },
    { name: "Ava Mercer", role: "Human Resources Manager", image: "/website/team/ava-mercer.jpg" },
  ],
};

export const CONTACT = {
  title: "Contact Us",
  heading: "We look forward to hearing from you!",
  formHeading: "Send Your Message",
};

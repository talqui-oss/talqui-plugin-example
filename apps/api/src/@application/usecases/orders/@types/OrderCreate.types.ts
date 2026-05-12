export interface IOrderCreateUseCaseProps {
  customerName: string;
  items: {
    flavorID: string;
    scoops: number;
  }[];
}

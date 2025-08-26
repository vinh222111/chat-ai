// Dữ liệu categories với ID từ feedback
const categories = [
    {
        "_id": "682ec34331d8b56270a8af8b",
        "name": "Hà Nội",
        "image": "https://i.pinimg.com/736x/ac/27/50/ac2750aefd89c4cc77b963fad153d477.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af8c",
        "name": "Hồ Chí Minh",
        "image": "https://i.pinimg.com/736x/83/2c/d1/832cd1e62c6068260bf9960e58f4e7d4.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af8e",
        "name": "Hội An",
        "image": "https://i.pinimg.com/736x/de/2f/0c/de2f0c22fc081745c89180f32673319f.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af8f",
        "name": "Huế",
        "image": "https://i.pinimg.com/736x/9c/90/0b/9c900b10806e8ffc4c3630d77682cc3e.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af90",
        "name": "Nha Trang",
        "image": "https://i.pinimg.com/736x/39/d0/3b/39d03b2a0be458c389b1740922e115b9.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af91",
        "name": "Đà Lạt",
        "image": "https://i.pinimg.com/736x/cc/aa/b9/ccaab9802e1baae89e44329bc244bcbd.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af92",
        "name": "Vũng Tàu",
        "image": "https://i.pinimg.com/736x/a7/ed/f2/a7edf2456a129a8f1e88886a4ad8595a.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af93",
        "name": "Cần Thơ",
        "image": "https://i.pinimg.com/736x/59/cb/c2/59cbc280ee301b8dc1ca3ce4476cb2e8.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af94",
        "name": "Phú Quốc",
        "image": "https://i.pinimg.com/736x/e9/70/9d/e9709d52b60764df6d3108f3f7cff704.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af95",
        "name": "Hạ Long",
        "image": "https://i.pinimg.com/736x/e8/7d/87/e87d8748b8fdd2615c24b306eeca7e78.jpg"
    },
    {
        "_id": "682ec34331d8b56270a8af96",
        "name": "Sa Pa",
        "image": "https://i.pinimg.com/736x/e8/cd/c0/e8cdc09a492a581f56d7ddfd1e2195e8.jpg"
    },
    {
        "_id": "682f55804374d8e40b36ea8a",
        "name": "Hà Giang",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/2b/3d/03/2b3d03796e08e2082f1a44de27b0d0c1.jpg"
    },
    {
        "_id": "682f55a64374d8e40b36ea8c",
        "name": "An Giang",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/c6/9d/69/c69d6908aca18a7e8bd74f9e604642d9.jpg"
    },
    {
        "_id": "682f585a4374d8e40b36ea92",
        "name": "Lào Cai",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/3f/4f/36/3f4f360570a60b45d2daed9b1a6247e9.jpg"
    },
    {
        "_id": "682f58604374d8e40b36ea94",
        "name": "Quảng Ninh",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/df/25/5c/df255c66acdd9b286d8d5f2026f4c7f5.jpg"
    },
    {
        "_id": "682f58694374d8e40b36ea96",
        "name": "Bình Thuận",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/ca/91/0d/ca910db1063c3c76d4e360b993fda830.jpg"
    },
    {
        "_id": "682f586e4374d8e40b36ea98",
        "name": "Bình Định",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/7f/05/d2/7f05d26cbe455b55ce2b108ab7e03f62.jpg"
    },
    {
        "_id": "683ab9b506f0673f3f0eaa1d",
        "name": "Đà Nẵng",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/32/f0/11/32f01197c72d5fc489fbfbb1e3d015b2.jpg"
    },
    {
        "_id": "683aba2806f0673f3f0eaa22",
        "name": "Kiên Giang",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/66/14/38/6614382154668fb8a13c4c869597a40f.jpg"
    },
    {
        "_id": "683aba7d06f0673f3f0eaa27",
        "name": "Hòa Bình",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/b8/c0/c8/b8c0c8bcdbc7c4837a22c296b44eb8aa.jpg"
    },
    {
        "_id": "683abaae06f0673f3f0eaa2d",
        "name": "Ninh Bình",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/49/1c/4a/491c4aeededdf7ece96ac7c5d070e745.jpg"
    },
    {
        "_id": "683abb0406f0673f3f0eaa32",
        "name": "Quảng Nam",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/83/01/91/8301911b889aa24ebd9e093fba1e0870.jpg"
    },
    {
        "_id": "683abb2a06f0673f3f0eaa35",
        "name": "Quảng Bình",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/11/f7/af/11f7af66933e6ab8c992573c283fd0ba.jpg"
    },
    {
        "_id": "683abb8406f0673f3f0eaa38",
        "name": "Thanh Hóa",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/2f/91/29/2f9129a34f1eb96da774d93493c3bfa3.jpg"
    },
    {
        "_id": "683abbf206f0673f3f0eaa40",
        "name": "Cao Bằng",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/2f/8a/a3/2f8aa309ed2e0cfef353515a8b27e988.jpg"
    },
    {
        "_id": "683abc1a06f0673f3f0eaa43",
        "name": "Bắc Kạn",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/2e/a0/3c/2ea03cd906857ed5c537e1995152c7b6.jpg"
    },
    {
        "_id": "683abc2706f0673f3f0eaa44",
        "name": "Tây Ninh",
        "__v": 0,
        "image": "https://i.pinimg.com/736x/3a/28/4d/3a284de6fa74ce819db9a14a3ccc01fa.jpg"
    }
];

// Export để sử dụng trong index.js
module.exports = categories;
